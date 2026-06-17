from enum import Enum

class JornadaEnum(str, Enum):
    DIURNA = "Diurna"
    NOCTURNA = "Nocturna"
    AMBAS = "Ambas"

class TipoEspacioEnum(str, Enum):
    TEORICO = "Teórico"
    COMPUTO = "Cómputo"
    LABORATORIO = "Laboratorio"

class Horas(str, Enum):
    H06 = "06:00:00"
    H07 = "07:00:00"
    H08 = "08:00:00"
    H09 = "09:00:00"
    H10 = "10:00:00"
    H11 = "11:00:00"
    H12 = "12:00:00"
    H13 = "13:00:00"
    H14 = "14:00:00"
    H15 = "15:00:00"
    H16 = "16:00:00"
    H17 = "17:00:00"
    H18 = "18:00:00"
    H20 = "20:00:00"
    H21 = "21:00:00"
    H22 = "22:00:00"

class DiasSemana(str, Enum):
    Lunes = "Lunes"
    Martes = "Martes"
    Miercoles = "Miercoles"
    Jueves = "Jueves"
    Viernes = "Viernes"
    Sabado = "Sabado"
    
class Grupos(str, Enum):
    Sistemas = "Sistemas"
    Industrial = "Industrial"