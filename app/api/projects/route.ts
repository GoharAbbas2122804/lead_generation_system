import { NextResponse } from 'next/server';
import { getProjects, createProject, updateProject } from '@/lib/store';
import { cacheDel } from '@/lib/cache/redis';

export async function GET() {
  try {
    const projects = await getProjects();
    return NextResponse.json({ projects });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to fetch projects.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { name, value, startDate, dueDate, milestones = [], leadId } = body;

    if (!name) {
      return NextResponse.json({ error: 'Project name is required.' }, { status: 400 });
    }

    const newProject = await createProject({
      leadId,
      name,
      status: 'active',
      value: Number(value) || 0,
      startDate,
      dueDate,
      milestones,
    });

    await cacheDel('stats:global');
    return NextResponse.json({ success: true, project: newProject });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to create project.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const { id, milestones, status } = body;

    if (!id) {
      return NextResponse.json({ error: 'Project ID is required.' }, { status: 400 });
    }

    const updated = await updateProject(id, { milestones, status });
    if (!updated) {
      return NextResponse.json({ error: 'Project not found.' }, { status: 404 });
    }

    await cacheDel('stats:global');
    return NextResponse.json({ success: true, project: updated });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update project.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
