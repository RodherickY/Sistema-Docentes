<?php

namespace App\Modules\AcademicStructure;

use App\Http\Controllers\Controller;
use App\Models\AcademicYear;
use App\Models\Grade;
use App\Models\Section;
use App\Models\Subject;
use App\Models\TeacherAssignment;
use App\Models\User;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AcademicController extends Controller
{
    public function catalogs(): JsonResponse
    {
        return response()->json([
            'years' => AcademicYear::orderByDesc('is_active')->orderByDesc('name')->get(),
            'grades' => Grade::orderBy('order_index')->get(),
            'sections' => Section::with('grade')->orderBy('grade_id')->orderBy('name')->get(),
            'subjects' => Subject::orderBy('name')->get(),
        ]);
    }

    public function storeYear(Request $request): JsonResponse
    {
        if (!$request->user()->isAdmin()) {
            return response()->json(['message' => 'Solo el Administrador puede crear periodos académicos.'], 403);
        }

        $data = $request->validate([
            'name' => ['required', 'string', 'max:60'],
            'start_date' => ['required', 'date'],
            'end_date' => ['required', 'date', 'after_or_equal:start_date'],
            'is_active' => ['boolean'],
        ]);

        $year = AcademicYear::create($data);
        AuditLogger::log('academic.year_created', 'academic', 'AcademicYear', $year->id);

        return response()->json(['year' => $year], 201);
    }

    public function assignments(Request $request): JsonResponse
    {
        $user = $request->user();
        $query = TeacherAssignment::with([
            'teacher:id,name,email,specialty',
            'academicYear',
            'grade',
            'section',
            'subject',
        ])->where('is_active', true);

        if (!$user->isAdmin() && !$user->isCoordinator()) {
            $query->where('teacher_id', $user->id);
        } elseif ($request->filled('teacher_id')) {
            $query->where('teacher_id', $request->integer('teacher_id'));
        }

        return response()->json(['assignments' => $query->orderBy('grade_id')->orderBy('section_id')->get()]);
    }

    public function storeAssignment(Request $request): JsonResponse
    {
        if (!$request->user()->isAdmin()) {
            return response()->json(['message' => 'Solo el Administrador puede registrar asignaciones docentes.'], 403);
        }

        $data = $request->validate([
            'teacher_id' => ['required', 'exists:users,id'],
            'academic_year_id' => ['required', 'exists:academic_years,id'],
            'grade_id' => ['required', 'exists:grades,id'],
            'section_id' => ['required', 'exists:sections,id'],
            'subject_id' => ['required', 'exists:subjects,id'],
        ]);

        $section = Section::findOrFail($data['section_id']);
        if ($section->grade_id !== (int) $data['grade_id']
            || $section->academic_year_id !== (int) $data['academic_year_id']) {
            return response()->json(['message' => 'La sección debe pertenecer al grado y periodo académico indicados.'], 422);
        }
        if (!User::findOrFail($data['teacher_id'])->is_active) {
            return response()->json(['message' => 'El docente debe tener una cuenta activa.'], 422);
        }

        $assignment = TeacherAssignment::updateOrCreate(
            [
                'teacher_id' => $data['teacher_id'],
                'academic_year_id' => $data['academic_year_id'],
                'section_id' => $data['section_id'],
                'subject_id' => $data['subject_id'],
            ],
            [
                'grade_id' => $data['grade_id'],
                'is_active' => true,
            ]
        );

        AuditLogger::log('academic.assignment_created', 'academic', 'TeacherAssignment', $assignment->id);

        return response()->json([
            'assignment' => $assignment->load(['teacher:id,name,email', 'academicYear', 'grade', 'section', 'subject']),
        ], 201);
    }

    public function destroyAssignment(Request $request, int $id): JsonResponse
    {
        if (!$request->user()->isAdmin()) {
            return response()->json(['message' => 'Acceso denegado.'], 403);
        }

        $assignment = TeacherAssignment::findOrFail($id);
        $assignment->update(['is_active' => false]);
        AuditLogger::log('academic.assignment_deactivated', 'academic', 'TeacherAssignment', $id);

        return response()->json(['message' => 'Asignación desactivada.']);
    }
}
