FROM python:3.13-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY simplify ./simplify
COPY app ./app
COPY data/bronze ./data/bronze
COPY docs ./docs
RUN python -m simplify.cli calibrate && python -c "from simplify import lake; lake.build(force=True)"
EXPOSE 8027
RUN chown -R 1000 /app
USER 1000
CMD ["python", "-m", "uvicorn", "app.api:app", "--host", "0.0.0.0", "--port", "8027"]
