import os
import base64
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.base import MIMEBase
from email.mime.text import MIMEText
from email import encoders
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

router = APIRouter(prefix="/email", tags=["email"])


class EnviarHorarioRequest(BaseModel):
    correo: str
    nombre: str
    pdf_base64: str


@router.post("/enviar-horario-docente")
def enviar_horario_docente(body: EnviarHorarioRequest):
    smtp_host = os.getenv("SMTP_HOST", "smtp.gmail.com")
    smtp_port = int(os.getenv("SMTP_PORT", "587"))
    smtp_user = os.getenv("SMTP_USER", "")
    smtp_pass = os.getenv("SMTP_PASS", "")

    if not smtp_user or not smtp_pass:
        raise HTTPException(
            status_code=500,
            detail="SMTP no configurado: agrega SMTP_USER y SMTP_PASS al .env",
        )

    try:
        msg = MIMEMultipart()
        msg["From"] = smtp_user
        msg["To"] = body.correo
        msg["Subject"] = f"Horario Académico 2025-2 — {body.nombre}"

        texto = (
            f"Estimado(a) {body.nombre},\n\n"
            "Adjunto encontrará su horario de clases para el período académico 2025-2.\n\n"
            "Universidad Libre Seccional Barranquilla\n"
            "Sistema de Programación Académica\n\n"
            "Este correo fue generado automáticamente. Por favor no responder."
        )
        msg.attach(MIMEText(texto, "plain", "utf-8"))

        pdf_data = base64.b64decode(body.pdf_base64)
        part = MIMEBase("application", "pdf")
        part.set_payload(pdf_data)
        encoders.encode_base64(part)
        safe_name = body.nombre.replace(" ", "-").replace("/", "-")
        part.add_header("Content-Disposition", f'attachment; filename="horario-{safe_name}.pdf"')
        msg.attach(part)

        with smtplib.SMTP(smtp_host, smtp_port) as server:
            server.ehlo()
            server.starttls()
            server.login(smtp_user, smtp_pass)
            server.sendmail(smtp_user, body.correo, msg.as_string())

        return {"enviado": True, "correo": body.correo}

    except smtplib.SMTPAuthenticationError:
        raise HTTPException(status_code=500, detail="Error de autenticación SMTP. Verifica SMTP_USER y SMTP_PASS.")
    except smtplib.SMTPRecipientsRefused:
        raise HTTPException(status_code=400, detail=f"Correo rechazado por el servidor: {body.correo}")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error al enviar: {str(e)}")
