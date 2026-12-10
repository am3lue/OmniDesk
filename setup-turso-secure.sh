#!/bin/bash
# OmniDesk Turso Setup - Secure Version
# Reads credentials from .env file, never outputs secrets
# Usage: ./setup-turso-secure.sh [database-name]

set -euo pipefail

# Colors for output (no secrets in colors)
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
DB_NAME="${1:-omnidesk}"
ENV_FILE=".env"
SCHEMA_FILE="schema.sql"

# Helper functions
log_info() { echo -e "${BLUE}[INFO]${NC} $*"; }
log_success() { echo -e "${GREEN}[SUCCESS]${NC} $*"; }
log_warn() { echo -e "${YELLOW}[WARN]${NC} $*"; }
log_error() { echo -e "${RED}[ERROR]${NC} $*"; }

# Securely read a value from .env file
# Never echoes the value, only returns it via variable reference
read_env_var() {
    local var_name="$1"
    local default="${2:-}"
    
    if [[ ! -f "$ENV_FILE" ]]; then
        log_error ".env file not found at $ENV_FILE"
        return 1
    fi
    
    # Use grep with fixed strings, handle quotes and spaces
    local value
    value=$(grep -E "^${var_name}=" "$ENV_FILE" | head -n1 | cut -d'=' -f2- | sed 's/^["\x27]//;s/["\x27]$//')
    
    if [[ -z "$value" && -n "$default" ]]; then
        value="$default"
    fi
    
    # Export to caller via global variable (bash nameref)
    printf -v "$var_name" '%s' "$value"
}

# Mask a string for safe display (first 4, last 4 chars)
mask_secret() {
    local secret="$1"
    local len=${#secret}
    if [[ $len -le 8 ]]; then
        echo "****"
    else
        echo "${secret:0:4}...${secret: -4}"
    fi
}

# Main execution
main() {
    log_info "OmniDesk Secure Turso Setup"
    log_info "Database: $DB_NAME"
    log_info "Reading credentials from $ENV_FILE (never displayed)"
    
    # Check prerequisites
    if ! command -v turso &> /dev/null; then
        log_error "Turso CLI not found. Install: curl -sSfL https://get.tur.so/install.sh | bash"
        exit 1
    fi
    
    if [[ ! -f "$SCHEMA_FILE" ]]; then
        log_error "Schema file not found: $SCHEMA_FILE"
        exit 1
    fi
    
    # Read credentials from .env (silently)
    read_env_var TURSO_URL
    read_env_var TURSO_AUTH_TOKEN
    read_env_var SESSION_SECRET
    read_env_var NEXT_PUBLIC_APP_URL
    
    # Validate required credentials
    local missing=()
    [[ -z "${TURSO_URL:-}" ]] && missing+=("TURSO_URL")
    [[ -z "${TURSO_AUTH_TOKEN:-}" ]] && missing+=("TURSO_AUTH_TOKEN")
    [[ -z "${SESSION_SECRET:-}" ]] && missing+=("SESSION_SECRET")
    
    if [[ ${#missing[@]} -gt 0 ]]; then
        log_error "Missing required variables in .env: ${missing[*]}"
        exit 1
    fi
    
    # Display masked info for verification
    log_info "Turso URL: $(mask_secret "$TURSO_URL")"
    log_info "Auth Token: $(mask_secret "$TURSO_AUTH_TOKEN")"
    log_info "Session Secret: $(mask_secret "$SESSION_SECRET")"
    
    # Verify Turso auth (skip if CLI is in weird state)
    if turso auth whoami &> /dev/null; then
        log_success "Turso authentication verified"
    else
        log_warn "Turso auth check failed (CLI issue), proceeding with credentials from .env"
    fi
    
    # Check if database exists, create if not
    if ! turso db show "$DB_NAME" &> /dev/null; then
        log_info "Creating database: $DB_NAME"
        if ! turso db create "$DB_NAME"; then
            log_error "Failed to create database"
            exit 1
        fi
        log_success "Database created: $DB_NAME"
    else
        log_info "Database already exists: $DB_NAME"
    fi
    
    # Apply schema
    log_info "Applying schema from $SCHEMA_FILE..."
    if turso db shell "$DB_NAME" < "$SCHEMA_FILE"; then
        log_success "Schema applied successfully"
    else
        log_error "Schema application failed"
        exit 1
    fi
    
    # Verify tables
    log_info "Verifying tables..."
    local table_count
    table_count=$(turso db shell "$DB_NAME" ".tables" 2>/dev/null | wc -w)
    log_success "Tables created: $table_count"
    
    # Generate session secret if not provided
    if [[ -z "${SESSION_SECRET:-}" ]]; then
        SESSION_SECRET=$(openssl rand -base64 32)
        log_info "Generated new SESSION_SECRET"
    fi
    
    # Output Vercel configuration (secrets masked)
    echo ""
    log_success "Setup complete! Add these to Vercel Environment Variables:"
    echo ""
    printf "  %-30s %s\n" "TURSO_URL" "$(mask_secret "$TURSO_URL")"
    printf "  %-30s %s\n" "TURSO_AUTH_TOKEN" "$(mask_secret "$TURSO_AUTH_TOKEN")"
    printf "  %-30s %s\n" "SESSION_SECRET" "$(mask_secret "$SESSION_SECRET")"
    printf "  %-30s %s\n" "NEXT_PUBLIC_APP_URL" "${NEXT_PUBLIC_APP_URL:-https://your-app.vercel.app}"
    echo ""
    log_info "Full values are in your .env file - copy from there to Vercel dashboard"
    echo ""
    log_info "Next steps:"
    log_info "  1. Add the above variables to Vercel Dashboard → Settings → Environment Variables"
    log_info "  2. Deploy: vercel --prod"
    log_info "  3. Test at your Vercel URL"
}

# Run main with all arguments
main "$@"