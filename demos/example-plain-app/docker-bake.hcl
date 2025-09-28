variable "DEFAULT_LOCAL_TAG" {
  default = "local"
}

variable "LEDGER_PORTAL_TAG" {
  default = "${DEFAULT_LOCAL_TAG}"
}

variable "AUDIT_ENGINE_TAG" {
  default = "${DEFAULT_LOCAL_TAG}"
}

variable "INVOICE_API_TAG" {
  default = "${DEFAULT_LOCAL_TAG}"
}

target "ledger-portal" {
  context = "./typescript-react-web"
  dockerfile = "Dockerfile"
  tags = ["ledger-portal:${LEDGER_PORTAL_TAG}"]
}

target "audit-engine" {
  context = "./java-gradle-api"
  dockerfile = "Dockerfile"
  tags = ["audit-engine:${AUDIT_ENGINE_TAG}"]
}

target "invoice-api" {
  context = "./python-fast-api"
  dockerfile = "Dockerfile"
  tags = ["invoice-api:${INVOICE_API_TAG}"]
}

group "demo" {
  targets = ["ledger-portal", "audit-engine", "invoice-api"]
}
