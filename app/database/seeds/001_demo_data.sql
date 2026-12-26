-- TaskFlow 2.0 initial demonstration data.
-- Optional seed for development and demonstration environments.
-- Execute through the seed runner for transactional,
-- repeatable and non-destructive initialization.

WITH personal_project AS (
    INSERT INTO public.projects (
        name,
        description
    )
    VALUES (
        'Personal',
        'Personal tasks and everyday priorities'
    )
    ON CONFLICT (name) DO NOTHING
    RETURNING id
)
INSERT INTO public.tasks (
    project_id,
    title,
    description,
    priority,
    status,
    due_date,
    created_at,
    updated_at
)
SELECT
    p.id,
    sample.title,
    sample.description,
    sample.priority,
    sample.status,
    NULL,
    CURRENT_TIMESTAMP - sample.time_offset,
    CURRENT_TIMESTAMP - sample.time_offset
FROM personal_project p
CROSS JOIN (
    VALUES
        (
            'Explore the TaskFlow dashboard',
            'Get familiar with your task manager.',
            'Medium',
            'To Do',
            INTERVAL '0 seconds'
        ),
        (
            'Plan this week''s priorities',
            'Choose the most important tasks to complete first.',
            'High',
            'To Do',
            INTERVAL '1 second'
        ),
        (
            'Take a short break',
            'A little reset goes a long way.',
            'Low',
            'Completed',
            INTERVAL '2 seconds'
        )
) AS sample (
    title,
    description,
    priority,
    status,
    time_offset
);
