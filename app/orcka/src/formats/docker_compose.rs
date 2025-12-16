use regex::Regex;
use serde::Deserialize;
use std::collections::HashMap;
use std::sync::OnceLock;

pub fn is_match(filename: &str) -> bool {
    static RE: OnceLock<Regex> = OnceLock::new();
    let re = RE.get_or_init(|| Regex::new(r"^.*compose.*\.(yaml|yml)$").expect("Invalid regex"));

    re.is_match(filename)
}

#[derive(Debug, Deserialize)]
pub struct Compose {
    pub services: Option<HashMap<String, Service>>,
}

#[derive(Debug, Deserialize)]
pub struct Service {
    pub image: Option<String>,
    pub depends_on: Option<DependsOn>,
}

#[derive(Debug, Deserialize)]
#[serde(untagged)]
pub enum DependsOn {
    List(Vec<String>),
    Map(HashMap<String, Condition>),
}

#[derive(Debug, Deserialize)]
pub struct Condition {
    pub condition: String,
}

pub fn parse(content: &str) -> Result<Compose, serde_yaml::Error> {
    serde_yaml::from_str(content)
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
            "composer.json",
            "my-compose.txt",
        ];

        for name in matching {
            assert!(is_match(name), "Expected '{}' to match", name);
        }

        for name in non_matching {
            assert!(!is_match(name), "Expected '{}' not to match", name);
        }
    }

    #[test]
    fn test_parse_compose() {
        let yaml = r#"
        services:
          web:
            image: nginx
            depends_on:
              - db
              - redis
          db:
            image: postgres
          redis:
            image: redis
        "#;

        let compose = parse(yaml).unwrap();
        let services = compose.services.unwrap();

        assert!(services.contains_key("web"));
        assert!(services.contains_key("db"));
        assert!(services.contains_key("redis"));

        let web = services.get("web").unwrap();
        if let Some(DependsOn::List(deps)) = &web.depends_on {
            assert!(deps.contains(&"db".to_string()));
            assert!(deps.contains(&"redis".to_string()));
        } else {
            panic!("Expected list dependency");
        }
    }
}
