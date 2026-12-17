"""Builds fake Anthropic SDK responses, so tests never make a real API call."""

from types import SimpleNamespace


def fake_tool_use_message(sentences: list[dict], translation: str):
    """A message whose only content block is a tool_use call, shaped like
    the real `anthropic` SDK's response."""

    block = SimpleNamespace(
        type="tool_use",
        input={"sentences": sentences, "translation": translation},
    )
    return SimpleNamespace(content=[block])


def fake_text_only_message(text: str = "sorry, I can't do that"):
    """A message with no tool_use block -- simulates Claude ignoring the
    forced tool call, which should be treated as an invalid reply."""

    block = SimpleNamespace(type="text", text=text)
    return SimpleNamespace(content=[block])
