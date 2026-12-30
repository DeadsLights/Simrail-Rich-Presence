@echo off
cd /d "%~dp0"
if not exist node_modules call npm install
start "" /min npm start
