use crate::formats::docker_bake::{self, Bake};
use crate::formats::docker_compose::{self, Compose, DependsOn};
use clap::Args;
use std::collections::{HashMap, HashSet};
use std::error::Error;
use std::fs;
use std::path::Path;

#[derive(Args, Debug)]
pub struct InfoArgs {
    /// Path to the Docker Compose or Docker Bake file
    #[arg(short, long)]
    pub file: String,

    /// Print dependency graph
    #[arg(short, long)]
    pub graph: bool,
}

pub fn run(args: InfoArgs) -> Result<(), Box<dyn Error>> {
    let path = Path::new(&args.file);
    let filename = path.file_name().and_then(|s| s.to_str()).unwrap_or("");
    let content = fs::read_to_string(path)?;

    if docker_compose::is_match(filename) {
        println!("Detected Docker Compose file: {}", filename);
        let compose = docker_compose::parse(&content)?;
        if args.graph {
            print_compose_graph(&compose);
        }
    } else if docker_bake::is_match(filename) {
        println!("Detected Docker Bake file: {}", filename);
        let bake = docker_bake::parse(&content)?;
        if args.graph {
            print_bake_graph(&bake);
        }
    } else {
        println!("Unknown file format: {}", filename);
    }

    Ok(())
}

fn print_compose_graph(compose: &Compose) {
    if let Some(services) = &compose.services {
        let mut adj: HashMap<&String, Vec<&String>> = HashMap::new();
        for (name, service) in services {
            let mut deps = Vec::new();
            if let Some(depends_on) = &service.depends_on {
                match depends_on {
                    DependsOn::List(list) => {
                        for dep in list {
                            deps.push(dep);
                        }
                    }
                    DependsOn::Map(map) => {
                        for dep in map.keys() {
                            deps.push(dep);
                        }
                    }
                }
            }
            adj.insert(name, deps);
        }

        print_dependency_tree(&adj);
    } else {
        println!("No services found.");
    }
}

fn print_bake_graph(bake: &Bake) {
    let mut adj: HashMap<&String, Vec<&String>> = HashMap::new();

    // Add targets
    if let Some(targets) = &bake.target {
        for (name, target) in targets {
            let mut deps = Vec::new();
            if let Some(inherits) = &target.inherits {
                for parent in inherits {
                    deps.push(parent);
                }
            }
            adj.insert(name, deps);
        }
    }

    // Add groups
    if let Some(groups) = &bake.group {
        for (name, group) in groups {
            let mut deps = Vec::new();
            if let Some(targets) = &group.targets {
                for target in targets {
                    deps.push(target);
                }
            }
            adj.insert(name, deps);
        }
    }

    if adj.is_empty() {
        println!("No targets or groups found.");
    } else {
        print_dependency_tree(&adj);
    }
}

fn print_dependency_tree(adj: &HashMap<&String, Vec<&String>>) {
    // Find roots (nodes strictly not depended on by others within the explicit definition,
    // or just iterate all).
    // A true root is a node with in-degree 0. However, in compose, top-level services are roots.
    // Let's just print the tree for every node, identifying cycles if needed,
    // or better: print roots and recurse.

    // Calculate in-degree to find roots
    let mut in_degree: HashMap<&String, usize> = HashMap::new();
    for node in adj.keys() {
        in_degree.entry(node).or_insert(0);
    }
    for deps in adj.values() {
        for dep in deps {
            *in_degree.entry(dep).or_insert(0) += 1;
        }
    }

    let mut roots: Vec<&&String> = in_degree
        .iter()
        .filter(|(_, deg)| **deg == 0)
        .map(|(node, _)| node)
        .collect();

    // Sort logic for consistent output
    roots.sort();

    if roots.is_empty() && !adj.is_empty() {
        println!("Cyclic dependency graph detected. Printing all nodes:");
        let mut nodes: Vec<&&String> = adj.keys().collect();
        nodes.sort();
        for node in nodes {
            print_node(node, adj, 0, &mut HashSet::new());
        }
    } else {
        for root in roots {
            print_node(root, adj, 0, &mut HashSet::new());
        }
    }
}

fn print_node(
    node: &String,
    adj: &HashMap<&String, Vec<&String>>,
    indent: usize,
    visited: &mut HashSet<String>,
) {
    let prefix = "  ".repeat(indent);
    println!("{}{}", prefix, node);

    if visited.contains(node) {
        println!("{}  (cycle)", prefix);
        return;
    }
    visited.insert(node.clone());

    if let Some(deps) = adj.get(node) {
        for dep in deps {
            print_node(dep, adj, indent + 1, visited);
        }
    }

    visited.remove(node);
}
