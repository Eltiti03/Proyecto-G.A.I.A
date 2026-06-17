#!/bin/bash
echo "Checking backend status..."
echo "Testing if backend is running on localhost:8000"
curl -s http://localhost:8000/health || echo "Backend not responding on localhost:8000"
echo "Checking alternative ports..."
for port in 8000 8080 3001 5000; do
  if curl -s http://localhost:$port/ > /dev/null; then
    echo "Found service on port $port"
    curl -s http://localhost:$port/
    break
  fi
done
