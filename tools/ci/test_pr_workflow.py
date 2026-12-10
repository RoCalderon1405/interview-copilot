from pathlib import Path
import re


WORKFLOW = Path(__file__).parents[2] / ".github" / "workflows" / "pr-checks.yml"


def test_pull_request_workflow_is_read_only_and_validation_only():
    text = WORKFLOW.read_text(encoding="utf-8")

    assert "pull_request:" in text
    assert "permissions:" in text
    assert "contents: read" in text
    assert "persist-credentials: false" in text
    assert "actions/checkout@" in text
    assert "actions/setup-python@" in text
    assert "actions/setup-node@" in text
    assert "npm run test:electron" in text
    assert "npm run test:ui" in text
    assert "npm run test:audio" in text
    assert "npm run lint:electron" in text
    assert "npm run build" in text
    assert "python -m pytest" in text
    assert "windows-latest" not in text
    assert "upload-artifact" not in text
    assert "secrets." not in text

    api_job_start = text.index("  api-tests:")
    api_job_end = text.index("  desktop-tests:", api_job_start)
    api_job = text[api_job_start:api_job_end]
    api_step_names = re.findall(r"^      - name: (.+)$", api_job, re.MULTILINE)
    assert "Test PR workflow wiring" in api_step_names
    assert api_step_names.index("Test PR workflow wiring") > api_step_names.index("Set up Python")
    assert api_step_names.index("Test PR workflow wiring") < api_step_names.index(
        "Install declared API test dependencies"
    )
    invocation = re.search(
        r"^      - name: Test PR workflow wiring\n        run: ([^\n]+)$",
        api_job,
        re.MULTILINE,
    )
    assert invocation is not None
    assert invocation.group(1) == "python tools/ci/test_pr_workflow.py"
    assert invocation.start() < api_job.index("      - name: Run API tests")


if __name__ == "__main__":
    test_pull_request_workflow_is_read_only_and_validation_only()
