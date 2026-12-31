-- TaskFlow 2.0
-- Migration: 001_initial_schema
-- Purpose: Create the initial application database schema.

-- =========================================================
-- Projects table
-- =========================================================

CREATE TABLE public.projects (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(120) NOT NULL UNIQUE,
    description TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT projects_name_not_empty
        CHECK (char_length(btrim(name)) > 0),

    CONSTRAINT projects_description_length
        CHECK (char_length(description) <= 500)
);

-- =========================================================
-- Tasks table
-- =========================================================

CREATE TABLE public.tasks (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    project_id INTEGER NOT NULL,
    title VARCHAR(120) NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    priority VARCHAR(10) NOT NULL DEFAULT 'Medium',
    status VARCHAR(20) NOT NULL DEFAULT 'To Do',
    due_date DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT tasks_project_fk
        FOREIGN KEY (project_id)
        REFERENCES public.projects(id)
        ON DELETE RESTRICT,

    CONSTRAINT tasks_title_not_empty
        CHECK (char_length(btrim(title)) > 0),

    CONSTRAINT tasks_description_length
        CHECK (char_length(description) <= 500),

    CONSTRAINT tasks_priority_valid
        CHECK (priority IN ('Low', 'Medium', 'High')),

    CONSTRAINT tasks_status_valid
        CHECK (status IN ('To Do', 'In Progress', 'Completed'))
);

-- =========================================================
-- Indexes
-- =========================================================

CREATE INDEX idx_tasks_project_id
    ON public.tasks (project_id);

CREATE INDEX idx_tasks_status
    ON public.tasks (status);

CREATE INDEX idx_tasks_priority
    ON public.tasks (priority);

CREATE INDEX idx_tasks_due_date
    ON public.tasks (due_date);

CREATE INDEX idx_tasks_created_at
    ON public.tasks (created_at DESC);

-- =========================================================
-- Automatic timestamp management
-- =========================================================

CREATE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$;

CREATE TRIGGER projects_set_updated_at
    BEFORE UPDATE ON public.projects
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER tasks_set_updated_at
    BEFORE UPDATE ON public.tasks
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();
