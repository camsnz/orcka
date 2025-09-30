#!/bin/bash

# Testing Health Check Module
# Checks unit tests, contract tests, and code coverage

set -euo pipefail

# Individual testing check functions
check_unit_tests() {
    local test_output
    if test_output=$(pnpm test:ci 2>&1); then
        print_check_result "success" "All unit tests passing"
        return 0
    else
        # Check if it's a "no tests found" scenario
        if echo "$test_output" | grep -q "No test files found"; then
            print_check_result "warning" "No test files found" "pnpm test --watch"
            return 1  # Warning
        elif echo "$test_output" | grep -q "::error"; then
            # Count GitHub Actions error annotations
            local error_count
            error_count=$(echo "$test_output" | grep -c "::error" || echo "0")
            print_check_result "error" "$error_count test failures detected" "pnpm test"
            return 2  # Error
        else
            print_check_result "error" "Test run failed" "pnpm test"
            return 2  # Error
        fi
    fi
}

check_contract_tests() {
    if find src/contract -name "*.spec.*" -type f 2>/dev/null | grep -q .; then
        # Run contract tests using dedicated config (no coverage)
        if pnpm test:contract >/dev/null 2>&1; then
            print_check_result "success" "All contract tests passing"
            return 0
        else
            print_check_result "error" "Contract tests failing" "pnpm test:contract"
            return 2  # Error
        fi
    else
        print_check_result "info" "No contract tests found"
        return 0  # No tests is not an error
    fi
}

check_code_coverage() {
    if [[ -f "etc/reports/coverage/coverage-summary.json" ]]; then
        local coverage_pct
        if command -v jq >/dev/null 2>&1; then
            coverage_pct=$(jq -r '.total.lines.pct' etc/reports/coverage/coverage-summary.json 2>/dev/null || echo "0")
            if [[ "$coverage_pct" != "null" && "$coverage_pct" != "0" ]]; then
                local signal=$(get_coverage_signal "$coverage_pct")
                if [[ ${coverage_pct%.*} -ge 80 ]]; then
                    print_check_result "success" "${coverage_pct}% coverage ($signal)"
                    return 0
                elif [[ ${coverage_pct%.*} -ge 60 ]]; then
                    print_check_result "warning" "${coverage_pct}% coverage ($signal)" "pnpm test:coverage:ci"
                    return 1
                else
                    print_check_result "warning" "${coverage_pct}% coverage ($signal)" "pnpm test:coverage:ci"
                    return 1
                fi
            else
                print_check_result "warning" "No coverage data available" "pnpm test:coverage:ci"
                return 1  # Warning
            fi
        else
            print_check_result "warning" "jq command not found - cannot parse coverage" "brew install jq"
            return 1  # Warning
        fi
    else
        print_check_result "warning" "No coverage data available" "pnpm test:coverage:ci"
        return 1  # Warning
    fi
}

check_testing() {
    print_section_header "Testing Health"
    
    local test_status="success"
    local summary_parts=()
    local guidance=""
    
    # Run individual checks
    check_unit_tests
    local unit_exit=$?
    
    check_contract_tests
    local contract_exit=$?
    
    check_code_coverage
    local coverage_exit=$?
    
    # Build summary and determine status
    if [[ $unit_exit -eq 0 ]]; then
        summary_parts+=("✅ Unit tests passing")
    elif [[ $unit_exit -eq 1 ]]; then
        summary_parts+=("⚠️ Unit test warnings")
        test_status="warning"
    else
        summary_parts+=("❌ Unit tests failing")
        test_status="error"
        guidance="Fix failing tests immediately - they indicate broken functionality. "
    fi
    
    if [[ $contract_exit -eq 0 ]]; then
        summary_parts+=("✅ Contract tests passing")
    elif [[ $contract_exit -eq 1 ]]; then
        summary_parts+=("⚠️ Contract test warnings")
        [[ "$test_status" == "success" ]] && test_status="warning"
    else
        summary_parts+=("❌ Contract tests failing")
        test_status="error"
        guidance+="Fix contract test failures - they indicate broken CLI behavior. "
    fi
    
    # Handle coverage with specific guidance
    if [[ $coverage_exit -eq 0 ]]; then
        summary_parts+=("✅ Good coverage")
    else
        summary_parts+=("⚠️ Coverage needs attention")
        [[ "$test_status" == "success" ]] && test_status="warning"
        local coverage_pct=$(jq -r '.total.lines.pct' etc/reports/coverage/coverage-summary.json 2>/dev/null || echo "0")
        guidance+="$(get_coverage_guidance "$coverage_pct")"
    fi
    
    # Update overall status
    case "$test_status" in
        "error") update_overall_status "❌" ;;
        "warning") update_overall_status "⚠️" ;;
    esac
    
    # Print section summary
    print_section_summary "Testing" "$test_status" "" "$guidance"
    
    # Collect emojis for overall summary
    local emoji_summary=""
    if [[ $unit_exit -eq 0 ]]; then
        emoji_summary+="✅"
    elif [[ $unit_exit -eq 1 ]]; then
        emoji_summary+="⚠️"
    else
        emoji_summary+="❌"
    fi
    
    if [[ $contract_exit -eq 0 ]]; then
        emoji_summary+=" ✅"
    elif [[ $contract_exit -eq 1 ]]; then
        emoji_summary+=" ⚠️"
    else
        emoji_summary+=" ❌"
    fi
    
    if [[ $coverage_exit -eq 0 ]]; then
        emoji_summary+=" ✅"
    elif [[ $coverage_exit -eq 1 ]]; then
        emoji_summary+=" ⚠️"
    else
        emoji_summary+=" ❌"
    fi
    
    add_section_emojis "Testing" "$emoji_summary"
}

# Run check if called directly
if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
    # Source common utilities
    SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
    source "$SCRIPT_DIR/common.sh"
    
    check_testing
fi
