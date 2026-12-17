import asyncio
from typing import Set

_subscribers: Set[asyncio.Queue] = set()
_loop: asyncio.AbstractEventLoop | None = None


def broadcast_event(event_name: str = "missions_updated") -> None:
    """Notify all connected SSE clients of a state change."""
    if not _subscribers or _loop is None:
        return
    for queue in list(_subscribers):
        _loop.call_soon_threadsafe(queue.put_nowait, event_name)


async def event_stream():
    global _loop
    _loop = asyncio.get_running_loop()
    queue: asyncio.Queue = asyncio.Queue()
    _subscribers.add(queue)
    try:
        yield "data: connected\n\n"
        while True:
            try:
                event_name = await asyncio.wait_for(queue.get(), timeout=25.0)
                yield f"data: {event_name}\n\n"
            except asyncio.TimeoutError:
                yield ": keepalive\n\n"
    finally:
        _subscribers.discard(queue)
