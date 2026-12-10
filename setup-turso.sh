#!/bin/bash
# Turso Database Setup Script for OmniDesk
# Run this after creating a Turso database at https://turso.tech

set -e

echo "🚀 OmniDesk Turso Setup"
echo "======================="

# Check if Turso CLI is installed
if ! command -v turso &> /dev/null; then
    echo "❌ Turso CLI not found. Installing..."
    curl -sSfL https://get.tur.so/install.sh | bash
    export PATH="$HOME/.turso:$PATH"
fi

# Check if logged in
if ! turso auth whoami &> /dev/null; then
    echo "🔐 Please log in to Turso:"
    turso auth login
fi

# Database name
DB_NAME="omnidesk"

echo ""
echo "📦 Creating database: $DB_NAME"
turso db create $DB_NAME

echo ""
echo "🔑 Getting connection info..."
DB_URL=$(turso db show $DB_NAME --url)
AUTH_TOKEN=$(turso db tokens create $DB_NAME --expiration never)

echo ""
echo "✅ Database created successfully!"
echo ""
echo "📋 Add these to your Vercel Environment Variables:"
echo "   TURSO_URL=$DB_URL"
echo "   TURSO_AUTH_TOKEN=$AUTH_TOKEN"
echo ""

# Generate session secret
SESSION_SECRET=$(openssl rand -base64 32)
echo "   SESSION_SECRET=$SESSION_SECRET"
echo ""

# Apply schema
echo "📊 Applying schema..."
turso db shell $DB_NAME < schema.sql

echo ""
echo "✅ Setup complete!"
echo ""
echo "📝 Next steps:"
echo "   1. Add the environment variables to Vercel dashboard"
echo "   2. Deploy: vercel --prod"
echo "   3. Test at your Vercel URL"
echo ""
echo "🔗 Useful commands:"
echo "   turso db shell $DB_NAME        # Interactive SQL shell"
echo "   turso db tokens list $DB_NAME  # List auth tokens"
echo "   turso db destroy $DB_NAME      # Delete database (careful!)"