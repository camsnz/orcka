use crate::model::{scan_directory, FileSystemNode};
use fuzzy_matcher::skim::SkimMatcherV2;
use fuzzy_matcher::FuzzyMatcher;
use ratatui::style::{Color, Modifier, Style};
use ratatui::text::Span;
use ratatui::widgets::{ListState};
use std::path::PathBuf;

pub enum InputMode {
    Normal,
    Search,
}

#[derive(Clone)]
pub enum NodeItem {
    ParentDir,
    Node(Vec<usize>),
}

pub struct App {
    pub current_path: PathBuf,
    pub root: FileSystemNode,
    pub show_all: bool,
    pub state: ListState,
    // (display_name_spans, is_docker, contains_docker, depth)
    pub flat_list: Vec<(Vec<Span<'static>>, bool, bool, usize)>,
    pub visible_items: Vec<NodeItem>,
    pub input_mode: InputMode,
    pub search_query: String,
    pub matcher: SkimMatcherV2,
    pub jump_stack: Option<usize>, // Track where we jumped from
}

impl App {
    pub fn new(path: PathBuf) -> Self {
        let root = scan_directory(&path).unwrap_or_else(|_| FileSystemNode::new(path.clone(), true));
        let mut app = Self {
            current_path: path,
            root,
            show_all: false,
            state: ListState::default(),
            flat_list: Vec::new(),
            visible_items: Vec::new(),
            input_mode: InputMode::Normal,
            search_query: String::new(),
            matcher: SkimMatcherV2::default(),
            jump_stack: None,
        };
        app.update_view();
        if !app.visible_items.is_empty() {
            app.state.select(Some(0));
        }
        app
    }

    pub fn update_view(&mut self) {
        self.visible_items.clear();
        self.flat_list.clear();
        
        // Add parent directory entry ("..")
        self.visible_items.push(NodeItem::ParentDir);
        self.flat_list.push((
            vec![Span::raw("  ▲ ..".to_string())],
            false,
            false,
            0,
        ));
        
        compute_visible(
            &self.root,
            vec![],
            0,
            &mut self.visible_items,
            &mut self.flat_list,
            self.show_all,
            &self.search_query,
            &self.matcher,
        );
    }

    pub fn get_node_mut(&mut self, path: &[usize]) -> Option<&mut FileSystemNode> {
        let mut current = &mut self.root;
        for &idx in path {
            if idx >= current.children.len() {
                return None;
            }
            current = &mut current.children[idx];
        }
        Some(current)
    }

    pub fn enter(&mut self) {
        if let Some(selected) = self.state.selected() {
            match self.visible_items.get(selected).cloned() {
                Some(NodeItem::ParentDir) => {
                    // Navigate to parent directory
                    if let Some(parent) = self.current_path.parent() {
                        let parent_path = parent.to_path_buf();
                        if let Ok(new_root) = scan_directory(&parent_path) {
                            self.current_path = parent_path;
                            self.root = new_root;
                            self.update_view();
                            self.state.select(Some(0));
                        }
                    }
                }
                Some(NodeItem::Node(path)) => {
                    // Check if it's a directory
                    if let Some(node) = self.get_node_ref(&path) {
                        if node.is_dir {
                            // Navigate into this directory
                            let new_path = node.path.clone();
                            if let Ok(new_root) = scan_directory(&new_path) {
                                self.current_path = new_path;
                                self.root = new_root;
                                self.update_view();
                                self.state.select(Some(0));
                            }
                        }
                    }
                }
                None => {}
            }
        }
    }

    pub fn get_node_ref(&self, path: &[usize]) -> Option<&FileSystemNode> {
        let mut current = &self.root;
        for &idx in path {
            if idx >= current.children.len() {
                return None;
            }
            current = &current.children[idx];
        }
        Some(current)
    }

    pub fn expand(&mut self) {
        // If we have a jump stack and we are at the parent (implied), pop check?
        // Logic: specific requirement "An immediate <right> after this would move back to the prior selection."
        // Meaning if I haven't moved since the jump.
        // But "immediate" implies sequence. Left -> Right.
        
        if let Some(jump_target) = self.jump_stack {
            // Restore selection
            self.state.select(Some(jump_target));
            self.jump_stack = None;
            return;
        }

        if let Some(selected) = self.state.selected() {
            if let Some(NodeItem::Node(path)) = self.visible_items.get(selected).cloned() {
                if let Some(node) = self.get_node_mut(&path) {
                    // If file, load services
                     if !node.is_dir && node.is_docker_related && !node.services_loaded {
                        node.load_services();
                    }
                    
                    if (node.is_dir || !node.children.is_empty()) && !node.expanded {
                        node.expanded = true;
                        self.update_view();
                    }
                }
            }
        }
    }

    pub fn collapse(&mut self) {
        if let Some(selected) = self.state.selected() {
            // Logic: 
            // 1. If currently expanded, collapse.
            // 2. If already collapsed, Jump to Parent.
            
            let mut jump_target = None;
            
            if let Some(NodeItem::Node(path)) = self.visible_items.get(selected).cloned() {
                if let Some(node) = self.get_node_mut(&path) {
                    if (node.is_dir || !node.children.is_empty()) && node.expanded {
                        node.expanded = false;
                        self.update_view();
                        self.jump_stack = None; // Reset stack on explicit action
                        return;
                    }
                }
                
                // If we are here, it wasn't expanded. Try to jump to parent.
                // Current path: [0, 1, 2]. Parent path: [0, 1].
                if path.len() > 1 {
                    let parent_path = path[..path.len()-1].to_vec();
                    // Find index of parent_path in visible_nodes
                     for (i, item) in self.visible_items.iter().enumerate() {
                        if let NodeItem::Node(p) = item {
                            if *p == parent_path {
                                jump_target = Some(i);
                                break;
                            }
                        }
                    }
                }
            }
            
            if let Some(idx) = jump_target {
                self.jump_stack = Some(selected); // Save where we came from
                self.state.select(Some(idx));
            } else {
                self.jump_stack = None;
            }
        }
    }

    pub fn toggle_hidden(&mut self) {
        self.show_all = !self.show_all;
        self.update_view();
    }

    pub fn next(&mut self) {
        self.jump_stack = None; // Moving clears jump history
        let i = match self.state.selected() {
            Some(i) => {
                if i >= self.visible_items.len().saturating_sub(1) {
                    0
                } else {
                    i + 1
                }
            }
            None => 0,
        };
        self.state.select(Some(i));
    }

    pub fn previous(&mut self) {
        self.jump_stack = None; // Moving clears jump history
        let i = match self.state.selected() {
            Some(i) => {
                if i == 0 {
                    if !self.visible_items.is_empty() {
                        self.visible_items.len() - 1
                    } else {
                        0
                    }
                } else {
                    i - 1
                }
            }
            None => 0,
        };
        self.state.select(Some(i));
    }
}

fn compute_visible(
    node: &FileSystemNode,
    path: Vec<usize>,
    depth: usize,
    visible_items: &mut Vec<NodeItem>,
    flat_list: &mut Vec<(Vec<Span<'static>>, bool, bool, usize)>,
    show_all: bool,
    search_query: &str,
    matcher: &SkimMatcherV2,
) {
    let interesting = node.is_docker_related || node.contains_docker_related;
    if !show_all && !interesting {
        // Exception: If node is a Service, always show it if parent is expanded?
        // Service nodes have is_docker_related=true.
        // Wait, if parent is visible, children are processed.
    }

    let mut matches = true;
    let mut indices = Vec::new();
    if !search_query.is_empty() {
        if let Some((_score, idxs)) = matcher.fuzzy_indices(&node.name, search_query) {
            indices = idxs;
        } else {
            matches = false;
        }
    }

    if matches {
        visible_items.push(NodeItem::Node(path.clone()));
        let indent = "  ".repeat(depth);
        let prefix = if node.is_dir || (!node.children.is_empty() && node.is_service) || (node.is_docker_related && !node.is_dir && (node.services_loaded || node.name.contains("compose"))) {
             // Show arrow for dirs, or services that have children (unlikely), or dockefiles that can extend? 
             // Logic: Show arrow if it has children OR if it CAN have children (compose file)
             // Simpler: Show arrow if expanded or children > 0?
             // But valid compose file might not have been loaded yet.
             // We use expanded state.
             if node.expanded { "▼ " } else if node.is_dir || (!node.children.is_empty()) || (node.is_docker_related && !node.is_service && !node.is_dir) { "▶ " } else { "  " }
        } else {
            "  "
        };
        // Fix logic: Only files that are compose-like can expand. 
        // We'll trust `node.load_services()` logic. 
        
        let mut spans = Vec::new();
        spans.push(Span::raw(format!("{}{}", indent, prefix)));

        if indices.is_empty() {
            spans.push(Span::raw(node.name.clone()));
        } else {
            let name = &node.name;
            let mut last_idx = 0;
            for idx in indices {
                if idx > last_idx {
                    spans.push(Span::raw(name[last_idx..idx].to_string()));
                }
                spans.push(Span::styled(
                    name[idx..idx + 1].to_string(),
                    Style::default().fg(Color::Red).add_modifier(Modifier::BOLD),
                ));
                last_idx = idx + 1;
            }
            if last_idx < name.len() {
                spans.push(Span::raw(name[last_idx..].to_string()));
            }
        }
        
        // Add (Service) tag?
        if node.is_service {
             spans.push(Span::styled(" (Service)", Style::default().fg(Color::Yellow)));
        }

        flat_list.push((
            spans,
            node.is_docker_related,
            node.contains_docker_related,
            depth,
        ));
    }

    if (node.is_dir || !node.children.is_empty()) && node.expanded {
        for (i, child) in node.children.iter().enumerate() {
            let mut new_path = path.clone();
            new_path.push(i);
            compute_visible(
                child,
                new_path,
                depth + 1,
                visible_items,
                flat_list,
                show_all,
                search_query,
                matcher,
            );
        }
    }
}
