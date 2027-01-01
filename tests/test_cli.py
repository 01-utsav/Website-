"""Unit tests for the Python Typer Portfolio CLI."""

from typer.testing import CliRunner

from cli.main import AVAILABLE_COMMANDS, cli_app, execute_command

runner = CliRunner()


def test_execute_all_core_commands():
    for cmd in AVAILABLE_COMMANDS:
        exit_code, output = execute_command(cmd)
        assert exit_code == 0
        assert len(output.strip()) > 0


def test_projects_featured_flag():
    code, output = execute_command("projects --featured")
    assert code == 0
    assert "CAREERLINK NEPAL" in output
    assert "Backend Playground" in output
    assert "Utsav.os" in output
    assert "CSV Processor" not in output


def test_unknown_command_returns_nonzero():
    code, output = execute_command("nonexistent")
    assert code == 2
    assert "Unknown command" in output


def test_typer_cli_runner():
    result = runner.invoke(cli_app, ["about"])
    assert result.exit_code == 0
    assert "Utsav Ghimire" in result.stdout
    assert "Pokhara University" in result.stdout
