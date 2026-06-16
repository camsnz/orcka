use crate::model::{FileSystemNode, scan_directory};
use crate::tui::tree::{NodeStyle, TreeAction, TreeCallbacks, TreeState};
use ratatui::style::Color;
use std::path::PathBuf;

pub enum InputMode {
    Normal,
    Search,
}

pub struct App {
    pub current_path: PathBuf,
    pub tree_state: TreeState<FileSystemNode>,
    pub show_all: bool,
    pub input_mode: InputMode,
}

impl App {
    pub fn new(path: PathBuf) -> Self {
        let root =
            scan_directory(&path).unwrap_or_else(|_| FileSystemNode::new(path.clone(), true));
        let tree_state = TreeState::new(root);

        let mut app = Self {
            current_path: path,
            tree_state,
            show_all: false,
            input_mode: InputMode::Normal,
        };
        app.tree_state.update_view(&app.clone_callbacks());
        app
    }

    // Helper to create a callbacks reference (since we need &self for callbacks but &mut self for tree_state)
    fn clone_callbacks(&self) -> AppCallbacks {
        AppCallbacks {
            show_all: self.show_all,
        }
    }

    pub fn update_view(&mut self) {
        let callbacks = self.clone_callbacks();
        self.tree_state.update_view(&callbacks);
    }

    pub fn next(&mut self) {
        self.tree_state.next();
    }

    pub fn previous(&mut self) {
        self.tree_state.previous();
    }

    pub fn expand(&mut self) {
        // Need mutable access to both tree_state and callbacks logic
        // First, check if we need lazy loading
        if let Some(crate::tui::tree::TreeItem::Node(path)) =
            self.tree_state.selected_item().cloned()
        {
            if let Some(node) = self.tree_state.get_node_mut(&path) {
                // Lazy load services for compose files
                if !node.is_dir && node.is_docker_related && !node.services_loaded {
                    node.load_services();
                }
            }
        }

        let callbacks = self.clone_callbacks();
        // Use a local struct that implements TreeCallbacks for the expand call
        let mut expand_callbacks = ExpandCallbacks { inner: callbacks };
        self.tree_state.expand(&mut expand_callbacks);
    }

    pub fn collapse(&mut self) {
        let callbacks = self.clone_callbacks();
        self.tree_state.collapse(&callbacks);
    }

    pub fn enter(&mut self) {
        // Handle enter based on current selection
        if let Some(item) = self.tree_state.selected_item().cloned() {
            match item {
                crate::tui::tree::TreeItem::ParentDir => {
                    if let Some(parent) = self.current_path.parent() {
                        let parent_path = parent.to_path_buf();
                        if let Ok(new_root) = scan_directory(&parent_path) {
                            self.current_path = parent_path;
                            self.tree_state.set_root(new_root);
                            self.update_view();
                            self.tree_state.list_state.select(Some(0));
                        }
                    }
                }
                crate::tui::tree::TreeItem::Node(path) => {
                    // Check if it's a directory
                    let should_navigate = if let Some(node) = self.tree_state.get_node(&path) {
                        node.is_dir
                    } else {
                        false
                    };

                    if should_navigate {
                        if let Some(node) = self.tree_state.get_node(&path) {
                            let new_path = node.path.clone();
                            if let Ok(new_root) = scan_directory(&new_path) {
                                self.current_path = new_path;
                                self.tree_state.set_root(new_root);
                                self.update_view();
                                self.tree_state.list_state.select(Some(0));
                            }
                        }
                    }
                }
            }
        }
    }

    pub fn toggle_hidden(&mut self) {
        self.show_all = !self.show_all;
        self.update_view();
    }

    /// Get the search query for display
    pub fn search_query(&self) -> &str {
        &self.tree_state.search_query
    }

    /// Push a character to the search query
    pub fn search_push(&mut self, c: char) {
        self.tree_state.search_query.push(c);
        self.update_view();
    }

    /// Pop a character from the search query
    pub fn search_pop(&mut self) {
        self.tree_state.search_query.pop();
        self.update_view();
    }

    /// Clear the search query
    pub fn search_clear(&mut self) {
        self.tree_state.search_query.clear();
        self.update_view();
    }
}

/// Callbacks struct for tree operations (separates borrow of callbacks data from tree_state)
#[derive(Clone)]
struct AppCallbacks {
    show_all: bool,
}

impl TreeCallbacks<FileSystemNode> for AppCallbacks {
    fn on_enter(&mut self, _path: &[usize]) -> TreeAction {
        // Handled in App::enter() directly due to borrowing constraints
        TreeAction::None
    }

    fn on_navigate_parent(&mut self) -> TreeAction {
        // Handled in App::enter() directly due to borrowing constraints
        TreeAction::None
    }

    fn on_before_expand(&mut self, _path: &[usize]) {
        // Handled in App::expand() directly due to borrowing constraints
    }

    fn node_style(&self, node: &FileSystemNode, _path: &[usize]) -> NodeStyle {
        let fg_color = if node.is_docker_related {
            Some(Color::Blue)
        } else {
            None
        };

        let secondary_style = node.contains_docker_related;

        let suffix_label = if node.is_service {
            Some(("(Service)".to_string(), Color::Yellow))
        } else {
            None
        };

        NodeStyle {
            fg_color,
            secondary_style,
            suffix_label,
        }
    }

    fn should_show(&self, node: &FileSystemNode, _path: &[usize]) -> bool {
        if self.show_all {
            return true;
        }
        // Show if docker-related or contains docker-related items
        node.is_docker_related || node.contains_docker_related || node.is_service
    }
}

/// Wrapper for expand callbacks (needs mutable reference)
struct ExpandCallbacks {
    inner: AppCallbacks,
}

impl TreeCallbacks<FileSystemNode> for ExpandCallbacks {
    fn on_enter(&mut self, path: &[usize]) -> TreeAction {
        self.inner.on_enter(path)
    }

    fn on_navigate_parent(&mut self) -> TreeAction {
        self.inner.on_navigate_parent()
    }

    fn on_before_expand(&mut self, _path: &[usize]) {
        // Lazy loading is handled in App::expand() before calling tree_state.expand()
    }

    fn node_style(&self, node: &FileSystemNode, path: &[usize]) -> NodeStyle {
        self.inner.node_style(node, path)
    }

    fn should_show(&self, node: &FileSystemNode, path: &[usize]) -> bool {
        self.inner.should_show(node, path)
    }
}
