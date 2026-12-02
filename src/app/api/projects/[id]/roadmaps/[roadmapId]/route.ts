import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser, requireAdmin, requireAuth } from "@/lib/auth";
import { requireProjectAccess } from "@/lib/projectAccess";
import {
  deleteRoadmap,
  getRoadmap,
  normalizeRoadmapPayload,
  RoadmapError,
  saveRoadmap,
} from "@/lib/roadmaps";

interface RouteParams {
  params: {
    id: string;
    roadmapId: string;
  };
}

function readIds(params: RouteParams["params"]): { projectId: number; roadmapId: number } | null {
  const projectId = Number(params.id);
  const roadmapId = Number(params.roadmapId);
  if (Number.isNaN(projectId) || Number.isNaN(roadmapId)) {
    return null;
  }
  return { projectId, roadmapId };
}

function errorResponse(method: string, params: RouteParams["params"], error: unknown, fallback: string) {
  if (error instanceof RoadmapError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  console.error(
    `${method} /api/projects/${params.id}/roadmaps/${params.roadmapId} failed:`,
    error
  );
  return NextResponse.json({ error: fallback }, { status: 500 });
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const user = await getAuthenticatedUser(request);
    const authError = requireAuth(user);
    if (authError) {
      return authError;
    }

    const ids = readIds(params);
    if (!ids) {
      return NextResponse.json({ error: "Invalid id" }, { status: 400 });
    }

    const accessError = await requireProjectAccess(user, ids.projectId);
    if (accessError) {
      return accessError;
    }

    const roadmap = await getRoadmap(ids.projectId, ids.roadmapId);
    if (!roadmap) {
      return NextResponse.json({ error: "Roadmap not found" }, { status: 404 });
    }

    return NextResponse.json({ roadmap });
  } catch (error) {
    return errorResponse("GET", params, error, "Failed to fetch roadmap");
  }
}

export async function PUT(request: NextRequest, { params }: RouteParams) {
  try {
    const user = await getAuthenticatedUser(request);
    const adminError = requireAdmin(user);
    if (adminError) {
      return adminError;
    }

    const ids = readIds(params);
    if (!ids) {
      return NextResponse.json({ error: "Invalid id" }, { status: 400 });
    }

    const accessError = await requireProjectAccess(user, ids.projectId);
    if (accessError) {
      return accessError;
    }

    const payload = normalizeRoadmapPayload(await request.json().catch(() => null));
    const roadmap = await saveRoadmap(ids.projectId, ids.roadmapId, payload);
    return NextResponse.json({ roadmap });
  } catch (error) {
    return errorResponse("PUT", params, error, "Failed to save roadmap");
  }
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const user = await getAuthenticatedUser(request);
    const adminError = requireAdmin(user);
    if (adminError) {
      return adminError;
    }

    const ids = readIds(params);
    if (!ids) {
      return NextResponse.json({ error: "Invalid id" }, { status: 400 });
    }

    const accessError = await requireProjectAccess(user, ids.projectId);
    if (accessError) {
      return accessError;
    }

    await deleteRoadmap(ids.projectId, ids.roadmapId);
    return NextResponse.json({ roadmapId: ids.roadmapId });
  } catch (error) {
    return errorResponse("DELETE", params, error, "Failed to delete roadmap");
  }
}
