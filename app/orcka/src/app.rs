use crate::model::FileSystemNode;
use fuzzy_matcher::skim::SkimMatcherV2;
use fuzzy_matcher::FuzzyMatcher;
use ratatui::style::{Color, Modifier, Style};
use ratatui::text::Span;
use ratatui::widgets::ListState;

pub enum InputMode {
    Normal,
    Search,
}

pub struct App {
    pub root: FileSystemNode,
    pub show_all: bool,
    pub state: ListState,
    // (display_name_spans, is_docker, contains_docker, depth)
    pub flat_list: Vec<(Vec<Span<'static>>, bool, bool, usize)>,
    pub visible_paths: Vec<Vec<usize>>,
    pub input_mode: InputMode,
    pub search_query: String,
    pub matcher: SkimMatcherV2,
}

impl App {
    pub fn new(root: FileSystemNode) -> Self {
        let mut app = Self {
            root,
            show_all: false,
            state: ListState::default(),
            flat_list: Vec::new(),
            visible_paths: Vec::new(),
            input_mode: InputMode::Normal,
            search_query: String::new(),
            matcher: SkimMatcherV2::default(),
        };
        app.update_view();
        if !app.visible_paths.is_empty() {
            app.state.select(Some(0));
        }
        app
    }

    pub fn update_view(&mut self) {
        self.visible_paths.clear();
        self.flat_list.clear();

        let root = &self.root;
        let show_all = self.show_all;
        let search_query = &self.search_query;
        let matcher = &self.matcher;

        for (i, child) in root.children.iter().enumerate() {
            compute_visible(
                child,
                vec![i],
                0,
                &mut self.visible_paths,
                &mut self.flat_list,
                show_all,
                search_query,
                matcher,
            );
        }
    }

    fn get_node_mut(&mut self, path: &[usize]) -> Option<&mut FileSystemNode> {
        let mut current = &mut self.root;
        for &idx in path {
            if idx < current.children.len() {
                current = &mut current.children[idx];
            } else {
                return None;
            }
        }
        Some(current)
    }

    pub fn expand(&mut self) {
        if let Some(selected) = self.state.selected() {
            if let Some(path) = self.visible_paths.get(selected).cloned() {
                if let Some(node) = self.get_node_mut(&path) {
                    if node.is_dir && !node.expanded {
                        node.expanded = true;
                        self.update_view();
                    }
                }
            }
        }
    }

    pub fn collapse(&mut self) {
        if let Some(selected) = self.state.selected() {
            if let Some(path) = self.visible_paths.get(selected).cloned() {
                if let Some(node) = self.get_node_mut(&path) {
                    if node.is_dir && node.expanded {
                        node.expanded = false;
                        self.update_view();
                    }
                }
            }
        }
    }

    pub fn toggle_hidden(&mut self) {
        self.show_all = !self.show_all;
        self.update_view();
    }

    pub fn next(&mut self) {
        let i = match self.state.selected() {
            Some(i) => {
                if !self.visible_paths.is_empty() && i >= self.visible_paths.len() - 1 {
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
        let i = match self.state.selected() {
            Some(i) => {
                if i == 0 {
                    if !self.visible_paths.is_empty() {
                        self.visible_paths.len() - 1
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
    visible_paths: &mut Vec<Vec<usize>>,
    flat_list: &mut Vec<(Vec<Span<'static>>, bool, bool, usize)>,
    show_all: bool,
    search_query: &str,
    matcher: &SkimMatcherV2,
) {
    let interesting = node.is_docker_related || node.contains_docker_related;
    if !show_all && !interesting {
        return;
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
        visible_paths.push(path.clone());
        let indent = "  ".repeat(depth);
        let prefix = if node.is_dir {
            if node.expanded {
                "▼ "
            } else {
                "▶ "
            }
        } else {
            "  "
        };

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

        flat_list.push((
            spans,
            node.is_docker_related,
            node.contains_docker_related,
            depth,
        ));
    }

    if node.is_dir && node.expanded {
        for (i, child) in node.children.iter().enumerate() {
            let mut new_path = path.clone();
            new_path.push(i);
            compute_visible(
                child,
                new_path,
                depth + 1,
                visible_paths,
                flat_list,
                show_all,
                search_query,
                matcher,
            );
        }
    }
}
