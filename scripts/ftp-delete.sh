#!/bin/bash

host=$1
user=$2
pass=$3
dst=$4

# Use lftp with optimized settings for deletion
{
    echo "set ftp:list-options -a"
    echo "set ssl:verify-certificate no"
    echo "set net:max-retries 3"
    echo "set net:timeout 30"
    echo "set net:reconnect-interval-base 5"
    echo "set ftp:passive-mode on"
    echo "set ftp:prefer-epsv off"
    echo "set cmd:parallel 2"
    echo "open $host"
    echo "user $user \"$pass\""
    echo "rm -rf $dst"
    echo "bye"
} | lftp

# Check exit status
if [ $? -eq 0 ]; then
    echo "FTP deletion completed successfully"
    exit 0
else
    echo "FTP deletion failed with exit code $?"
    exit 1
fi