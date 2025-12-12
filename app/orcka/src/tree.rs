//! Reusable tree view component with trait-based callbacks.
//!
//! This module provides a generic tree widget that can be used with any data type
//! that implements the `TreeNode` trait. Event handling is delegated through the
//! `TreeCallbacks` trait.

use fuzzy_matcher::skim::SkimMatcherV2;
use fuzzy_matcher::FuzzyMatcher;
use ratatui::style::{Color, Modifier, Style};
use ratatui::text::{Line, Span};
use ratatui::widgets::{Block, List, ListItem, ListState, StatefulWidget};
use ratatui::buffer::Buffer;
use ratatui::layout::Rect;

/// Trait that any tree data source must implement.
pub trait TreeNode: Clone {
    /// Display name for the node
    fn name(&self) -> &str;
    /// Whether this node can be expanded (has or can have children)
    fn is_expandable(&self) -> bool;
    /// Whether this node is currently expanded
    fn is_expanded(&self) -> bool;
    /// Set expanded state
    fn set_expanded(&mut self, expanded: bool);
    /// Get children of this node
    fn children(&self) -> &[Self];
    /// Get mutable children
    fn children_mut(&mut self) -> &mut Vec<Self>;
}

/// Style configuration for a tree node
#[derive(Clone, Default)]
pub struct NodeStyle {
    /// Foreground color for the node text
    pub fg_color: Option<Color>,
    /// Whether this node should show secondary styling (e.g., contains interesting items)
    pub secondary_style: bool,
    /// Optional suffix label (e.g., "(Service)")
    pub suffix_label: Option<(String, Color)>,
}

/// Actions that callbacks can return to control tree behavior
#[allow(dead_code)]
pub enum TreeAction {
    /// No action needed
    None,
    /// Refresh the visible items list
    RefreshView,
}

/// Callbacks for tree events - implement to handle data-specific operations
pub trait TreeCallbacks<N: TreeNode> {
    /// Called when Enter is pressed on a node. Returns path indices.
    fn on_enter(&mut self, path: &[usize]) -> TreeAction;
    
    /// Called when navigating to parent directory (..)
    fn on_navigate_parent(&mut self) -> TreeAction;
    
    /// Called before expanding a node (for lazy loading)
    fn on_before_expand(&mut self, path: &[usize]);
    
    /// Get style for a node
    fn node_style(&self, node: &N, path: &[usize]) -> NodeStyle;
    
    /// Filter predicate for showing items (e.g., show_all toggle)
    fn should_show(&self, node: &N, path: &[usize]) -> bool;
}

/// Identifies an item in the visible list
#[derive(Clone, Debug, PartialEq)]
pub enum TreeItem {
    /// Parent directory navigation (..)
    ParentDir,
    /// A node at the given path indices
    Node(Vec<usize>),
}

/// State for the tree view, managing selection and visible items
pub struct TreeState<N: TreeNode> {
    /// The root node of the tree
    pub root: N,
    /// List state for ratatui
    pub list_state: ListState,
    /// Currently visible items (flattened tree)
    pub visible_items: Vec<TreeItem>,
    /// Cached display data: (spans, style, depth)
    pub display_list: Vec<(Vec<Span<'static>>, NodeStyle, usize)>,
    /// Track where we jumped from for jump-back feature
    pub jump_stack: Option<usize>,
    /// Search/filter query
    pub search_query: String,
    /// Fuzzy matcher for search
    pub matcher: SkimMatcherV2,
    /// Whether to show parent directory entry
    pub show_parent_entry: bool,
}

impl<N: TreeNode> TreeState<N> {
    /// Create a new tree state with the given root
    pub fn new(root: N) -> Self {
        let mut state = Self {
            root,
            list_state: ListState::default(),
            visible_items: Vec::new(),
            display_list: Vec::new(),
            jump_stack: None,
            search_query: String::new(),
            matcher: SkimMatcherV2::default(),
            show_parent_entry: true,
        };
        state.list_state.select(Some(0));
        state
    }
    
    /// Replace the root node
    pub fn set_root(&mut self, root: N) {
        self.root = root;
        self.jump_stack = None;
    }

    /// Get reference to a node by path
    pub fn get_node(&self, path: &[usize]) -> Option<&N> {
        let mut current = &self.root;
        for &idx in path {
            if idx >= current.children().len() {
                return None;
            }
            current = &current.children()[idx];
        }
        Some(current)
    }

    /// Get mutable reference to a node by path
    pub fn get_node_mut(&mut self, path: &[usize]) -> Option<&mut N> {
        let mut current = &mut self.root;
        for &idx in path {
            if idx >= current.children().len() {
                return None;
            }
            current = &mut current.children_mut()[idx];
        }
        Some(current)
    }

    /// Get the currently selected item
    pub fn selected_item(&self) -> Option<&TreeItem> {
        self.list_state.selected().and_then(|i| self.visible_items.get(i))
    }

    /// Rebuild the visible items list
    pub fn update_view<C: TreeCallbacks<N>>(&mut self, callbacks: &C) {
        self.visible_items.clear();
        self.display_list.clear();

        // Add parent directory entry
        if self.show_parent_entry {
            self.visible_items.push(TreeItem::ParentDir);
            self.display_list.push((
                vec![Span::raw("  ▲ ..".to_string())],
                NodeStyle::default(),
                0,
            ));
        }

        // Recursively build visible list
        self.compute_visible(&self.root.clone(), vec![], 0, callbacks);
        
        // Ensure selection is valid
        if let Some(selected) = self.list_state.selected() {
            if selected >= self.visible_items.len() {
                self.list_state.select(if self.visible_items.is_empty() {
                    None
                } else {
                    Some(self.visible_items.len() - 1)
                });
            }
        }
    }

    fn compute_visible<C: TreeCallbacks<N>>(
        &mut self,
        node: &N,
        path: Vec<usize>,
        depth: usize,
        callbacks: &C,
    ) {
        // Check if node should be shown
        if !callbacks.should_show(node, &path) {
            return;
        }

        // Apply search filter
        let mut matches = true;
        let mut match_indices = Vec::new();
        if !self.search_query.is_empty() {
            if let Some((_score, idxs)) = self.matcher.fuzzy_indices(node.name(), &self.search_query) {
                match_indices = idxs;
            } else {
                matches = false;
            }
        }

        if matches {
            self.visible_items.push(TreeItem::Node(path.clone()));
            
            let style = callbacks.node_style(node, &path);
            let indent = "  ".repeat(depth);
            
            // Determine expand/collapse indicator
            let prefix = if node.is_expandable() {
                if node.is_expanded() { "▼ " } else { "▶ " }
            } else {
                "  "
            };

            let mut spans = Vec::new();
            spans.push(Span::raw(format!("{}{}", indent, prefix)));

            // Apply fuzzy match highlighting
            if match_indices.is_empty() {
                spans.push(Span::raw(node.name().to_string()));
            } else {
                let name = node.name();
                let mut last_idx = 0;
                for idx in match_indices {
                    if idx > last_idx {
                        spans.push(Span::raw(name[last_idx..idx].to_string()));
                    }
                    if idx < name.len() {
                        spans.push(Span::styled(
                            name[idx..idx + 1].to_string(),
                            Style::default().fg(Color::Red).add_modifier(Modifier::BOLD),
                        ));
                    }
                    last_idx = idx + 1;
                }
                if last_idx < name.len() {
                    spans.push(Span::raw(name[last_idx..].to_string()));
                }
            }

            // Add suffix label if present
            if let Some((label, color)) = &style.suffix_label {
                spans.push(Span::styled(
                    format!(" {}", label),
                    Style::default().fg(*color),
                ));
            }

            self.display_list.push((spans, style, depth));
        }

        // Process children if expanded
        if node.is_expanded() {
            for (i, child) in node.children().iter().enumerate() {
                let mut child_path = path.clone();
                child_path.push(i);
                self.compute_visible(child, child_path, depth + 1, callbacks);
            }
        }
    }

    /// Move selection to next item
    pub fn next(&mut self) {
        self.jump_stack = None;
        let i = match self.list_state.selected() {
            Some(i) => {
                if i >= self.visible_items.len().saturating_sub(1) {
                    0
                } else {
                    i + 1
                }
            }
            None => 0,
        };
        self.list_state.select(Some(i));
    }

    /// Move selection to previous item
    pub fn previous(&mut self) {
        self.jump_stack = None;
        let i = match self.list_state.selected() {
            Some(i) => {
                if i == 0 {
                    self.visible_items.len().saturating_sub(1)
                } else {
                    i - 1
                }
            }
            None => 0,
        };
        self.list_state.select(Some(i));
    }

    /// Expand the current node or restore from jump
    pub fn expand<C: TreeCallbacks<N>>(&mut self, callbacks: &mut C) {
        // If we have a jump stack, restore to previous position
        if let Some(jump_target) = self.jump_stack.take() {
            self.list_state.select(Some(jump_target));
            return;
        }

        if let Some(selected) = self.list_state.selected() {
            if let Some(TreeItem::Node(path)) = self.visible_items.get(selected).cloned() {
                // Allow callback to do lazy loading
                callbacks.on_before_expand(&path);
                
                if let Some(node) = self.get_node_mut(&path) {
                    if node.is_expandable() && !node.is_expanded() {
                        node.set_expanded(true);
                        self.update_view(callbacks);
                    }
                }
            }
        }
    }

    /// Collapse the current node or jump to parent
    pub fn collapse<C: TreeCallbacks<N>>(&mut self, callbacks: &C) {
        if let Some(selected) = self.list_state.selected() {
            let mut jump_target = None;

            if let Some(TreeItem::Node(path)) = self.visible_items.get(selected).cloned() {
                if let Some(node) = self.get_node_mut(&path) {
                    if node.is_expandable() && node.is_expanded() {
                        node.set_expanded(false);
                        self.update_view(callbacks);
                        self.jump_stack = None;
                        return;
                    }
                }

                // Jump to parent node in the tree
                if path.len() > 1 {
                    let parent_path = path[..path.len() - 1].to_vec();
                    for (i, item) in self.visible_items.iter().enumerate() {
                        if let TreeItem::Node(p) = item {
                            if *p == parent_path {
                                jump_target = Some(i);
                                break;
                            }
                        }
                    }
                }
            }

            if let Some(idx) = jump_target {
                self.jump_stack = Some(selected);
                self.list_state.select(Some(idx));
            } else {
                self.jump_stack = None;
            }
        }
    }

    /// Handle Enter key
    #[allow(dead_code)]
    pub fn enter<C: TreeCallbacks<N>>(&mut self, callbacks: &mut C) {
        if let Some(selected) = self.list_state.selected() {
            let action = match self.visible_items.get(selected).cloned() {
                Some(TreeItem::ParentDir) => callbacks.on_navigate_parent(),
                Some(TreeItem::Node(path)) => callbacks.on_enter(&path),
                None => TreeAction::None,
            };

            match action {
                TreeAction::RefreshView => {
                    self.update_view(callbacks);
                    self.list_state.select(Some(0));
                }
                TreeAction::None => {}
            }
        }
    }
}

/// Tree view widget for rendering
pub struct TreeView<'a, N: TreeNode> {
    block: Option<Block<'a>>,
    highlight_style: Style,
    highlight_symbol: &'a str,
    _marker: std::marker::PhantomData<N>,
}

impl<'a, N: TreeNode> TreeView<'a, N> {
    pub fn new() -> Self {
        Self {
            block: None,
            highlight_style: Style::default()
                .add_modifier(Modifier::BOLD)
                .bg(Color::DarkGray),
            highlight_symbol: "> ",
            _marker: std::marker::PhantomData,
        }
    }

    pub fn block(mut self, block: Block<'a>) -> Self {
        self.block = Some(block);
        self
    }

    pub fn highlight_style(mut self, style: Style) -> Self {
        self.highlight_style = style;
        self
    }

    pub fn highlight_symbol(mut self, symbol: &'a str) -> Self {
        self.highlight_symbol = symbol;
        self
    }
}

impl<'a, N: TreeNode> Default for TreeView<'a, N> {
    fn default() -> Self {
        Self::new()
    }
}

impl<N: TreeNode> StatefulWidget for TreeView<'_, N> {
    type State = TreeState<N>;

    fn render(self, area: Rect, buf: &mut Buffer, state: &mut Self::State) {
        let items: Vec<ListItem> = state
            .display_list
            .iter()
            .map(|(spans, style, _depth)| {
                let colored_spans: Vec<Span> = spans
                    .iter()
                    .map(|s| {
                        let content = s.content.clone();
                        // Preserve search highlighting (Red)
                        if s.style.fg == Some(Color::Red) {
                            s.clone()
                        } else if let Some(fg) = style.fg_color {
                            Span::styled(content, Style::default().fg(fg))
                        } else if style.secondary_style {
                            Span::styled(content, Style::default().fg(Color::Cyan))
                        } else {
                            Span::raw(content)
                        }
                    })
                    .collect();
                ListItem::new(Line::from(colored_spans))
            })
            .collect();

        let mut list = List::new(items)
            .highlight_style(self.highlight_style)
            .highlight_symbol(self.highlight_symbol);

        if let Some(block) = self.block {
            list = list.block(block);
        }

        StatefulWidget::render(list, area, buf, &mut state.list_state);
    }
}

