#!/bin/bash

host=$1
user=$2
pass=$3

shift 3

# Use lftp for better recursive support with optimized settings
lftp_commands="set ftp:list-options -a
set ssl:verify-certificate no
set cmd:parallel 4
set net:max-retries 3
set net:timeout 30
set net:reconnect-interval-base 5
set ftp:sync-mode off
set file:charset utf-8
set ftp:charset utf-8
set cmd:queue-parallel 4
set mirror:parallel-transfer-count 4
set xfer:clobber on
set net:socket-buffer 32768
set ftp:use-abor false
set ftp:passive-mode on
set ftp:prefer-epsv off
open $host
user $user \"$pass\""

while (( "$#" )); do
    src=$1
    dst=$2
    shift 2

    if [ -d "$src" ]; then
        lftp_commands+="
mirror -R --continue --delete --exclude-glob .DS_Store $src $dst"
    else
        lftp_commands+="
put -c $src -o $dst"
    fi
done

lftp_commands+="
bye"

echo "$lftp_commands" | lftp

# Check exit status
if [ $? -eq 0 ]; then
    echo "FTP upload completed successfully"
    exit 0
else
    echo "FTP upload failed with exit code $?"
    exit 1
fi