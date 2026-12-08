from pydantic import BaseModel


class ApplicationHealth(BaseModel):
    status: str


class DatabaseHealth(ApplicationHealth):
    database: str
