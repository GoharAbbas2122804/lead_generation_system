import { NextResponse } from 'next/server';
import { getProjects, createProject, updateProject } from '@/lib/store';

export async function GET() {
  try {
    const projects = await getProjects();
    return NextResponse.json({ projects });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to fetch projects.' }, { status: 500 });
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

    return NextResponse.json({ success: true, project: newProject });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to create project.' }, { status: 500 });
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

    return NextResponse.json({ success: true, project: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to update project.' }, { status: 500 });
  }
}
