FROM python:3.13-slim
WORKDIR /app
COPY requirements.txt .
RUN python -m pip install --no-cache-dir -r requirements.txt
COPY app ./app
COPY deploy/hosted.py ./deploy/hosted.py
EXPOSE 10000
CMD ["sh", "-c", "exec python -m uvicorn deploy.hosted:create --factory --host 0.0.0.0 --port ${PORT:-10000} --workers 1"]
