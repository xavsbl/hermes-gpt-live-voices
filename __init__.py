"""GPT Live Voice: bind the profile's own Hermes LLM without exposing a prompt RPC."""


def register(ctx) -> None:
    if not callable(getattr(ctx, 'register_rpc', None)) or not callable(getattr(ctx, 'register_auxiliary_task', None)):
        return
    from hermes_constants import get_hermes_home
    from pathlib import Path

    home = Path(get_hermes_home()).resolve(strict=True)
    ctx.register_auxiliary_task(
        'talk_desktop_persona', display_name='GPT Live Voice',
        description='Select faithful passages for a missing voice profile.',
        defaults={'provider': 'openai-codex', 'model': 'gpt-6.3-astra-900k',
                  'reasoning_effort': 'minimal', 'timeout': 60},
    )

    def writer_status(params, **kwargs):
        # The public method is read-only. Only the authenticated Python API
        # obtains the local callable, never arbitrary prompt text from an RPC.
        return {'version': 1}

    def complete(**kwargs):
        if Path(get_hermes_home()).resolve(strict=True) != home:
            raise PermissionError('Wrong writer profile')
        return ctx.llm.complete(**kwargs)

    writer_status.home = home
    writer_status.complete = complete
    ctx.register_rpc('writerStatus', writer_status)
