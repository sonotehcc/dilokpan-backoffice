#!/bin/bash

# Build script for servers with 1GB RAM or less
# This script creates swap space and optimizes the build process

set -e

echo "🔧 Preparing to build on low-memory server..."

# Check if running as root
if [ "$EUID" -ne 0 ]; then
    echo "⚠️  This script needs sudo privileges to create swap space"
    echo "Run: sudo bash build-on-low-memory-server.sh"
    exit 1
fi

# 1. Check current swap
echo "📊 Checking current swap space..."
free -h

# 2. Create swap file if not exists
SWAP_FILE="/swapfile"
SWAP_SIZE="2G"

if [ -f "$SWAP_FILE" ]; then
    echo "✅ Swap file already exists"
else
    echo "💾 Creating ${SWAP_SIZE} swap file..."
    fallocate -l $SWAP_SIZE $SWAP_FILE || dd if=/dev/zero of=$SWAP_FILE bs=1M count=2048
    chmod 600 $SWAP_FILE
    mkswap $SWAP_FILE
    swapon $SWAP_FILE

    # Make swap permanent
    if ! grep -q "$SWAP_FILE" /etc/fstab; then
        echo "$SWAP_FILE none swap sw 0 0" >> /etc/fstab
    fi

    # Optimize swap usage
    sysctl vm.swappiness=10
    sysctl vm.vfs_cache_pressure=50

    echo "✅ Swap created and activated"
fi

echo ""
echo "📊 Current memory status:"
free -h

echo ""
echo "🧹 Cleaning up before build..."
rm -rf .next
rm -rf node_modules/.cache

echo ""
echo "🔨 Starting optimized build process..."
echo "   Using minimal memory settings for 1GB RAM server"
echo ""

# Run build with minimal memory
su - $(logname) -c "cd $(pwd) && npm run build:low-mem"

echo ""
echo "✅ Build completed successfully!"
echo ""
echo "📊 Final memory status:"
free -h
