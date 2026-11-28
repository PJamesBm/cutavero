FROM pytorch/pytorch:2.5.1-cuda12.4-cudnn9-runtime
ENV PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg ca-certificates && rm -rf /var/lib/apt/lists/*
RUN printf 'torch==2.5.1\ntorchvision==0.20.1\n' > /tmp/constraints.txt && python -m pip install -c /tmp/constraints.txt spandrel==0.4.1 ninja==1.11.1.2 'numpy==1.26.4' 'Pillow>=10,<12' && python -m pip check
RUN mkdir -p /opt/vg-ai && python -c "from urllib.request import urlretrieve; urlretrieve('https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.1/RealESRGAN_x2plus.pth','/opt/vg-ai/RealESRGAN_x2plus.pth')"
COPY benchmark.py /opt/vg-ai/benchmark.py
WORKDIR /opt/vg-ai
ENTRYPOINT ["python", "/opt/vg-ai/benchmark.py"]
