"""Envío de correo SMTP (recuperación de contraseña)."""
from __future__ import annotations

import logging
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from urllib.parse import quote

from app.core.config import settings

logger = logging.getLogger(__name__)


def build_password_reset_url(token: str) -> str:
    base = settings.FRONTEND_URL.rstrip("/")
    return f"{base}/reset-password?token={quote(token, safe='')}"


def send_password_reset_email(to_email: str, reset_token: str) -> bool:
    """
    Envía el enlace de recuperación. Devuelve True si se envió por SMTP.
    Si SMTP no está configurado, registra el enlace en logs (nivel WARNING).
    """
    reset_url = build_password_reset_url(reset_token)
    if not (settings.SMTP_HOST or "").strip():
        logger.warning(
            "SMTP no configurado (SMTP_HOST). Enlace de recuperación para %s: %s",
            to_email,
            reset_url,
        )
        return False

    msg = MIMEMultipart("alternative")
    msg["Subject"] = settings.SMTP_SUBJECT_PASSWORD_RESET
    msg["From"] = settings.SMTP_FROM
    msg["To"] = to_email

    text = (
        f"Para restablecer tu contraseña en {settings.APP_NAME}, abre este enlace en tu navegador:\n\n"
        f"{reset_url}\n\n"
        f"Si no solicitaste este cambio, ignora este mensaje."
    )
    html = f"""\
<html><body>
<p>Para restablecer tu contraseña en <strong>{settings.APP_NAME}</strong>, haz clic en el siguiente enlace:</p>
<p><a href="{reset_url}">Restablecer contraseña</a></p>
<p>Si el botón no funciona, copia y pega esta URL en tu navegador:<br/><span style="word-break:break-all">{reset_url}</span></p>
<p style="color:#666;font-size:12px">Si no solicitaste este cambio, ignora este mensaje.</p>
</body></html>"""
    msg.attach(MIMEText(text, "plain", "utf-8"))
    msg.attach(MIMEText(html, "html", "utf-8"))

    try:
        if settings.SMTP_USE_SSL:
            server = smtplib.SMTP_SSL(settings.SMTP_HOST, settings.SMTP_PORT, timeout=30)
        else:
            server = smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=30)
            if settings.SMTP_USE_TLS:
                server.starttls()
        try:
            if settings.SMTP_USER:
                server.login(settings.SMTP_USER, settings.SMTP_PASSWORD or "")
            server.sendmail(settings.SMTP_FROM, [to_email], msg.as_string())
        finally:
            server.quit()
        logger.info("Correo de recuperación enviado a %s", to_email)
        return True
    except Exception:
        logger.exception("Error enviando correo de recuperación a %s", to_email)
        raise
