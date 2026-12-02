import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser, requireAdmin, requireAuth } from "@/lib/auth";
import { requireProjectAccess } from "@/lib/projectAccess";
import { createRoadmap, getRoadmapSummaries, RoadmapError } from "@/lib/roadmaps";

interface RouteParams {
  params: {
    id: string;
  };
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const user = await getAuthenticatedUser(request);
    const authError = requireAuth(user);
    if (authError) {
      return authError;
    }

    const projectId = Number(params.id);
    if (Number.isNaN(projectId)) {
      return NextResponse.json({ error: "Invalid project id" }, { status: 400 });
    }

    const accessError = await requireProjectAccess(user, projectId);
    if (accessError) {
      return accessError;
    }

    const roadmaps = await getRoadmapSummaries(projectId);
    return NextResponse.json({ roadmaps });
  } catch (error) {
    console.error(`GET /api/projects/${params.id}/roadmaps failed:`, error);
    return NextResponse.json({ error: "Failed to fetch roadmaps" }, { status: 500 });
  }
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const user = await getAuthenticatedUser(request);
    const adminError = requireAdmin(user);
    if (adminError) {
      return adminError;
    }

    const projectId = Number(params.id);
    if (Number.isNaN(projectId)) {
      return NextResponse.json({ error: "Invalid project id" }, { status: 400 });
    }

    const accessError = await requireProjectAccess(user, projectId);
    if (accessError) {
      return accessError;
    }

    const body = (await request.json().catch(() => null)) as { name?: unknown } | null;
    const roadmap = await createRoadmap(projectId, body?.name);
    return NextResponse.json({ roadmap }, { status: 201 });
  } catch (error) {
    if (error instanceof RoadmapError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }

    console.error(`POST /api/projects/${params.id}/roadmaps failed:`, error);
    return NextResponse.json({ error: "Failed to create roadmap" }, { status: 500 });
  }
}
