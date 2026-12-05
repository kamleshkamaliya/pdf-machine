# Build the PDFCPU binary
FROM golang:1.26-bookworm AS pdfcpu-builder

RUN CGO_ENABLED=0 go install github.com/pdfcpu/pdfcpu/cmd/pdfcpu@v0.16.4

# Prepare the application environment
FROM node:22-bookworm-slim AS pdf-runtime

WORKDIR /app

# Install PDF engines and native dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    openssl \
    python3 \
    python3-venv \
    qpdf \
    poppler-utils \
    tesseract-ocr \
    tesseract-ocr-eng \
    libreoffice-writer \
    fonts-liberation \
    build-essential \
    pkg-config \
    libcairo2-dev \
    libpango1.0-dev \
    libjpeg-dev \
    libgif-dev \
    librsvg2-dev \
    libgl1 \
    libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

# Install PDFCPU
COPY --from=pdfcpu-builder /go/bin/pdfcpu /usr/local/bin/pdfcpu

# Create the Python virtual environment
RUN python3 -m venv /opt/pdf-venv

ENV PATH="/opt/pdf-venv/bin:${PATH}"

# Install Python PDF libraries
RUN pip install --no-cache-dir \
    pymupdf \
    pdf2docx \
    lxml



# Prepare the Next.js application
FROM pdf-runtime AS app-build
WORKDIR /app
COPY package.json package-lock.json ./
COPY prisma ./prisma/
RUN npm ci
RUN ./node_modules/.bin/prisma generate
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build
EXPOSE 5001
CMD ["npm", "start"]
