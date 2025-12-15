use regex::Regex;
use std::sync::OnceLock;

pub fn is_match(filename: &str) -> bool {
    static RE: OnceLock<Regex> = OnceLock::new();
    let re = RE.get_or_init(|| Regex::new(r"^.*compose.*\.(yaml|yml)$").expect("Invalid regex"));

    re.is_match(filename)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_docker_compose_matching() {
        let matching = vec![
            "docker-compose.yaml",
            "docker-compose.yml",
            "compose.yml",
            "dev-compose.yml",
            "staging.compose.yml",
            "compose-dev.yml",
            "compose.prod.yml",
            "docker-compose-modified.yml",
            "docker-compose.orcka.override-env.yml",
        ];

        let non_matching = vec![
            "dockerfile",
            "config.json",
            "readme.md",
            "composer.json", // Contains compose but wrong extension
            "my-compose.txt",
        ];

        for name in matching {
            assert!(is_match(name), "Expected '{}' to match", name);
        }

        for name in non_matching {
            assert!(!is_match(name), "Expected '{}' not to match", name);
        }
    }
}
