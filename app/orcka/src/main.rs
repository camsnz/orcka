use std::error::Error;
use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::cmp::Ordering;

use crossterm::{
    event::{self, DisableMouseCapture, EnableMouseCapture, Event, KeyCode, KeyEventKind},
    execute,
    terminal::{disable_raw_mode, enable_raw_mode, EnterAlternateScreen, LeaveAlternateScreen},
};
use ratatui::{
    backend::{Backend, CrosstermBackend},
    layout::{Constraint, Direction, Layout},
    style::{Color, Modifier, Style},
    text::{Line, Span},
    widgets::{Block, Borders, List, ListItem, ListState, Paragraph},
    Frame, Terminal,
};
use fuzzy_matcher::FuzzyMatcher;
use fuzzy_matcher::skim::SkimMatcherV2;

// --- Data Structures ---

#[derive(Debug, Clone)]
struct FileSystemNode {
    #[allow(dead_code)]
    path: PathBuf,
    name: String,
    is_dir: bool,
    children: Vec<FileSystemNode>,
    is_docker_related: bool,
    contains_docker_related: bool,
    expanded: bool,
}

impl FileSystemNode {
    fn new(path: PathBuf, is_dir: bool) -> Self {
        let name = path.file_name()
            .unwrap_or_default()
            .to_string_lossy()
            .into_owned();
        
        let mut node = Self {
            path,
            name: name.clone(),
            is_dir,
            children: Vec::new(),
            is_docker_related: false,
            contains_docker_related: false,
            expanded: false,
        };
        
        node.check_docker_status();
        node
    }

    fn check_docker_status(&mut self) {
        if self.is_dir {
            return;
        }
        let lower_name = self.name.to_lowercase();
        if lower_name.starts_with("dockerfile") {
            self.is_docker_related = true;
            return;
        }
        if lower_name.contains("docker-compose") && (lower_name.ends_with(".yml") || lower_name.ends_with(".yaml")) {
             self.is_docker_related = true;
             return;
        }
        if lower_name.contains("docker-bake") && lower_name.ends_with(".hcl") {
            self.is_docker_related = true;
            return;
        }
    }
}

fn scan_directory(path: &Path) -> io::Result<FileSystemNode> {
    let mut root = FileSystemNode::new(path.to_path_buf(), true);
    
    match fs::read_dir(path) {
        Ok(entries) => {
            for entry in entries {
                let entry = entry?;
                let path = entry.path();
                let is_dir = path.is_dir();
                
                let child = if is_dir {
                    scan_directory(&path)?
                } else {
                    FileSystemNode::new(path, false)
                };
                
                if child.is_docker_related || child.contains_docker_related {
                    root.contains_docker_related = true;
                }
                
                root.children.push(child);
            }
        }
        Err(_) => {}
    }

    root.children.sort_by(|a, b| {
        match (a.is_dir, b.is_dir) {
            (true, false) => Ordering::Less,
            (false, true) => Ordering::Greater,
            _ => a.name.cmp(&b.name),
        }
    });

    Ok(root)
}

// --- App Logic ---

enum InputMode {
    Normal,
    Search,
}

struct App {
    root: FileSystemNode,
    show_all: bool,
    state: ListState,
    // (display_name_spans, is_docker, contains_docker, depth)
    flat_list: Vec<(Vec<Span<'static>>, bool, bool, usize)>, 
    visible_paths: Vec<Vec<usize>>,
    input_mode: InputMode,
    search_query: String,
    matcher: SkimMatcherV2,
}

impl App {
    fn new(root: FileSystemNode) -> Self {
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

    fn update_view(&mut self) {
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
                matcher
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

    fn expand(&mut self) {
        if let Some(selected) = self.state.selected() {
            if let Some(path) = self.visible_paths.get(selected).cloned() {
                if let Some(node) = self.get_node_mut(&path) {
                    if node.is_dir {
                         if !node.expanded {
                             node.expanded = true;
                             self.update_view();
                         }
                    }
                }
            }
        }
    }
    
    fn collapse(&mut self) {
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

    fn toggle_hidden(&mut self) {
        self.show_all = !self.show_all;
        self.update_view();
    }
    
    fn next(&mut self) {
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

    fn previous(&mut self) {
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
    // Docker visibility check
    let interesting = node.is_docker_related || node.contains_docker_related;
    if !show_all && !interesting {
        return;
    }

    // Search check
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
            if node.expanded { "▼ " } else { "▶ " }
        } else { 
            "  " 
        };
        
        // Build spans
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
                    name[idx..idx+1].to_string(),
                    Style::default().fg(Color::Red).add_modifier(Modifier::BOLD)
                ));
                last_idx = idx + 1;
            }
            if last_idx < name.len() {
                spans.push(Span::raw(name[last_idx..].to_string()));
            }
        }

        flat_list.push((spans, node.is_docker_related, node.contains_docker_related, depth));
    }

    if node.is_dir && node.expanded {
        for (i, child) in node.children.iter().enumerate() {
            let mut new_path = path.clone();
            new_path.push(i);
            compute_visible(child, new_path, depth + 1, visible_paths, flat_list, show_all, search_query, matcher);
        }
    }
}

fn main() -> Result<(), Box<dyn Error>> {
    enable_raw_mode()?;
    let mut stdout = io::stdout();
    execute!(stdout, EnterAlternateScreen, EnableMouseCapture)?;
    let backend = CrosstermBackend::new(stdout);
    let mut terminal = Terminal::new(backend)?;

    let current_dir = std::env::current_dir()?;
    let root = scan_directory(&current_dir)?;
    let mut app = App::new(root);

    let res = run_app(&mut terminal, &mut app);

    disable_raw_mode()?;
    execute!(
        terminal.backend_mut(),
        LeaveAlternateScreen,
        DisableMouseCapture
    )?;
    terminal.show_cursor()?;

    if let Err(err) = res {
        println!("{:?}", err);
    }

    Ok(())
}

fn run_app<B: Backend>(terminal: &mut Terminal<B>, app: &mut App) -> io::Result<()> {
    loop {
        terminal.draw(|f| ui(f, app))?;

        if let Event::Key(key) = event::read()? {
            if key.kind == KeyEventKind::Press {
                match app.input_mode {
                    InputMode::Normal => match key.code {
                        KeyCode::Char('q') => return Ok(()),
                        KeyCode::Char('h') => app.toggle_hidden(),
                        KeyCode::Down | KeyCode::Char('j') => app.next(),
                        KeyCode::Up | KeyCode::Char('k') => app.previous(),
                        KeyCode::Right | KeyCode::Char('l') => app.expand(),
                        KeyCode::Left => app.collapse(),
                        KeyCode::Char('/') => {
                            app.input_mode = InputMode::Search;
                        }
                        _ => {}
                    },
                    InputMode::Search => match key.code {
                        KeyCode::Enter => {
                             app.input_mode = InputMode::Normal;
                        }
                        KeyCode::Esc => {
                            app.input_mode = InputMode::Normal;
                            app.search_query.clear();
                            app.update_view();
                        }
                        KeyCode::Backspace => {
                            app.search_query.pop();
                            app.update_view();
                        }
                        KeyCode::Char(c) => {
                            app.search_query.push(c);
                            app.update_view();
                        }
                        _ => {}
                    }
                }
            }
        }
    }
}

fn ui(f: &mut Frame, app: &mut App) {
    let chunks = Layout::default()
        .direction(Direction::Vertical)
        .constraints(
            [
                Constraint::Min(0),
                Constraint::Length(3),
            ]
            .as_ref(),
        )
        .split(f.area());

    let items: Vec<ListItem> = app.flat_list.iter().map(|(spans, is_docker, contains_docker, _depth)| {
        let mut style = Style::default();
        if *is_docker {
            style = style.fg(Color::Blue);
        } else if *contains_docker {
            style = style.fg(Color::Cyan); 
        }
        
        // Combine style + spans
        // We need to apply the base item style to the whole line, but method 2 is better:
        // Spans already have style if highlighted.
        // We just wrap them in a Line.
        // But we want the base text to have the file color.
        
        let colored_spans: Vec<Span> = spans.iter().map(|s| {
            let content = s.content.clone();
            // If the span has a specific style (the highlight), keep it.
            // Else apply the file color.
            if s.style.fg == Some(Color::Red) {
                s.clone()
            } else {
                Span::styled(content, style) // Apply file color
            }
        }).collect();
        
        ListItem::new(Line::from(colored_spans))
    }).collect();

    let list_block = Block::default()
        .borders(Borders::ALL)
        .title(format!("Orcka - {} (h: Toggle Hidden, /: Search, q: Quit)", app.root.name));

    let list = List::new(items)
        .block(list_block)
        .highlight_style(
            Style::default()
                .add_modifier(Modifier::BOLD)
                .bg(Color::DarkGray),
        )
        .highlight_symbol("> ");

    f.render_stateful_widget(list, chunks[0], &mut app.state);
    
    // Search bar
    match app.input_mode {
        InputMode::Search => {
             let search_block = Block::default().borders(Borders::ALL).title("Search");
             let p = Paragraph::new(app.search_query.as_str()).block(search_block);
             f.render_widget(p, chunks[1]);
        },
        InputMode::Normal => {
            if !app.search_query.is_empty() {
                let search_block = Block::default().borders(Borders::ALL).title("Filter");
                 let p = Paragraph::new(format!("Filtering by: {}", app.search_query)).block(search_block);
                 f.render_widget(p, chunks[1]);
            }
        }
    }
}

