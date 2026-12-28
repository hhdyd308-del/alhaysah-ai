#!/bin/sh
set -e
ollama pull qwen3:4b
ollama pull deepseek-r1:7b
ollama pull gpt-oss:20b
ollama pull mistral:7b
