# syntax=docker/dockerfile:1
# Jair OS — piloto AWS. Imagem Linux AMD64, não-root, base fixada por digest.
# Build reprodutível:  docker build --platform linux/amd64 -t jairos-pilot:dev aws-pilot/app
ARG BASE=python:3.12-slim@sha256:5b5fe805d367f8f5a359ded6ab2652b7f9a206453ee6ee789c0045ba6ec15016

FROM ${BASE} AS build
ENV PIP_DISABLE_PIP_VERSION_CHECK=1 PIP_NO_CACHE_DIR=1
COPY requirements.txt /tmp/requirements.txt
# CA extra opcional (proxy de build) entra como segredo do BuildKit: nunca vira camada.
RUN --mount=type=secret,id=extraca,required=false \
    python -m venv /opt/venv \
 && if [ -s /run/secrets/extraca ]; then export PIP_CERT=/run/secrets/extraca; fi \
 && /opt/venv/bin/pip install --only-binary=:all: -r /tmp/requirements.txt

FROM ${BASE}
LABEL org.opencontainers.image.title="jairos-aws-pilot" \
      org.opencontainers.image.source="https://github.com/jairpimentasouza-web/jair-os" \
      org.opencontainers.image.description="Jair OS — resumo de aulas fictícias (homologação AWS)"
RUN useradd --uid 10001 --no-create-home --shell /usr/sbin/nologin app
COPY --from=build /opt/venv /opt/venv
COPY --chown=root:root certs/rds-global-bundle.pem /app/certs/rds-global-bundle.pem
COPY --chown=root:root jairos_pilot /app/jairos_pilot
ENV PATH=/opt/venv/bin:$PATH PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PORT=8080
WORKDIR /app
USER 10001:10001
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=3s CMD python -c "import urllib.request,sys;sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8080/healthz',timeout=2).status==200 else 1)"
ENTRYPOINT ["python", "-m", "jairos_pilot.server"]
