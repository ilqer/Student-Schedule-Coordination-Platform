from pathlib import Path


def load_named_queries(path: Path) -> dict[str, str]:
    queries: dict[str, str] = {}
    current_name: str | None = None
    current_lines: list[str] = []

    with path.open('r', encoding='utf-8') as sql_file:
        for raw_line in sql_file:
            line = raw_line.rstrip('\n')
            if line.strip().startswith('-- name:'):
                if current_name and current_lines:
                    queries[current_name] = '\n'.join(current_lines).strip().rstrip(';') + ';'
                current_name = line.split(':', 1)[1].strip()
                current_lines = []
                continue

            if current_name is not None:
                current_lines.append(raw_line)

    if current_name and current_lines:
        queries[current_name] = '\n'.join(current_lines).strip().rstrip(';') + ';'

    return queries
