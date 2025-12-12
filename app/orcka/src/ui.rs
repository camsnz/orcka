use crate::app::{App, InputMode};
use ratatui::layout::{Constraint, Direction, Layout};
use ratatui::style::{Color, Modifier, Style};
use ratatui::text::Line;
use ratatui::text::Span;
use ratatui::widgets::{Block, Borders, List, ListItem, Paragraph};
use ratatui::Frame;

pub fn ui(f: &mut Frame, app: &mut App) {
    let chunks = Layout::default()
        .direction(Direction::Vertical)
        .constraints([Constraint::Min(0), Constraint::Length(3)].as_ref())
        .split(f.area());

    let items: Vec<ListItem> = app
        .flat_list
        .iter()
        .map(|(spans, is_docker, contains_docker, _depth)| {
            let mut style = Style::default();
            if *is_docker {
                style = style.fg(Color::Blue);
            } else if *contains_docker {
                style = style.fg(Color::Cyan);
            }

            // Combine style + spans
            let colored_spans: Vec<Span> = spans
                .iter()
                .map(|s| {
                    let content = s.content.clone();
                    if s.style.fg == Some(Color::Red) {
                        s.clone()
                    } else {
                        Span::styled(content, style) // Apply file color
                    }
                })
                .collect();

            ListItem::new(Line::from(colored_spans))
        })
        .collect();

    let list_block = Block::default()
        .borders(Borders::ALL)
        .title(format!(
            "Orcka - {} (h: Toggle Hidden, /: Search, q: Quit)",
            app.root.name
        ));

    let list = List::new(items)
        .block(list_block)
        .highlight_style(
            Style::default()
                .add_modifier(Modifier::BOLD)
                .bg(Color::DarkGray),
        )
        .highlight_symbol("> ");

    f.render_stateful_widget(list, chunks[0], &mut app.state);

    match app.input_mode {
        InputMode::Search => {
            let search_block = Block::default().borders(Borders::ALL).title("Search");
            let p = Paragraph::new(app.search_query.as_str()).block(search_block);
            f.render_widget(p, chunks[1]);
        }
        InputMode::Normal => {
            if !app.search_query.is_empty() {
                let search_block = Block::default().borders(Borders::ALL).title("Filter");
                let p = Paragraph::new(format!("Filtering by: {}", app.search_query))
                    .block(search_block);
                f.render_widget(p, chunks[1]);
            }
        }
    }
}
