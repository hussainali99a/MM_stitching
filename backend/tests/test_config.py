import pytest
from pydantic import ValidationError

from app.core.config import Settings


def test_database_password_is_secret_and_url_is_escaped():
    settings = Settings(
        _env_file=None,
        db_user="mm_admin",
        db_password="example-password",
    )

    assert "example-password" not in str(settings.db_password)
    assert settings.database_url.render_as_string(hide_password=False).startswith(
        "postgresql+psycopg://mm_admin:example-password@"
    )


def test_database_port_is_range_validated():
    with pytest.raises(ValidationError):
        Settings(_env_file=None, db_port=70000)
