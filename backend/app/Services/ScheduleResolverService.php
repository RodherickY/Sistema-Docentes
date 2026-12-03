<?php

namespace App\Services;

use App\Models\ClassSchedule;
use App\Models\WeeklyPlan;
use Carbon\Carbon;
use Carbon\CarbonPeriod;

class ScheduleResolverService
{
    public function resolveOccurrences(string $startDate, string $endDate, ?int $teacherId = null, bool $includePrivatePlans = false): array
    {
        $query = ClassSchedule::with([
            'assignment.subject',
            'assignment.grade',
            'assignment.section',
            'assignment.teacher:id,name,email',
            'exceptions',
        ])->where('is_active', true);

        if ($teacherId !== null) {
            $query->whereHas('assignment', fn ($q) => $q->where('teacher_id', $teacherId)->where('is_active', true));
        }

        $schedules = $query->get();

        $plansQuery = WeeklyPlan::with($includePrivatePlans
            ? ['sharedVersion.session', 'personalSession']
            : ['sharedVersion.session'])
            ->whereBetween('class_date', [$startDate, $endDate]);
        if (!$includePrivatePlans) {
            $plansQuery->where('source_origin', 'shared');
        }
        if ($teacherId !== null) {
            $plansQuery->where('user_id', $teacherId);
        }
        $plans = $plansQuery->get()->keyBy(fn (WeeklyPlan $p) => $p->class_schedule_id . '|' . $p->class_date);
        if (!$includePrivatePlans) {
            $plans->each(fn (WeeklyPlan $p) => $p->makeHidden('personal_session_id'));
        }

        $occurrences = [];
        $period = CarbonPeriod::create(Carbon::parse($startDate), Carbon::parse($endDate));

        foreach ($period as $date) {
            $dateStr = $date->toDateString();
            $isoDow = (int) $date->dayOfWeekIso;

            foreach ($schedules as $sched) {
                // Check exceptions matching original_date or new_date
                $exceptionOnOrig = $sched->exceptions->firstWhere('original_date', $dateStr);
                $exceptionMovedToHere = $sched->exceptions
                    ->where('exception_type', 'rescheduled')
                    ->firstWhere('new_date', $dateStr);

                if (!$exceptionMovedToHere && !$exceptionOnOrig
                    && (($sched->valid_from && $dateStr < $sched->valid_from)
                        || ($sched->valid_to && $dateStr > $sched->valid_to))) {
                    continue;
                }

                if ($exceptionMovedToHere) {
                    $plan = $plans->get($sched->id . '|' . $dateStr);
                    $occurrences[] = $this->formatOccurrence(
                        $sched,
                        $dateStr,
                        $isoDow,
                        $exceptionMovedToHere->new_start_time ?: $sched->start_time,
                        $exceptionMovedToHere->new_end_time ?: $sched->end_time,
                        $exceptionMovedToHere->new_classroom ?: $sched->classroom,
                        'rescheduled',
                        $exceptionMovedToHere->reason,
                        $plan
                    );
                    continue;
                }

                if ((int) $sched->day_of_week !== $isoDow) {
                    if ($exceptionOnOrig?->exception_type === 'extra') {
                        $plan = $plans->get($sched->id . '|' . $dateStr);
                        $occurrences[] = $this->formatOccurrence(
                            $sched,
                            $dateStr,
                            $isoDow,
                            $exceptionOnOrig->new_start_time ?: $sched->start_time,
                            $exceptionOnOrig->new_end_time ?: $sched->end_time,
                            $exceptionOnOrig->new_classroom ?: $sched->classroom,
                            'extra',
                            $exceptionOnOrig->reason,
                            $plan
                        );
                    }
                    continue;
                }

                if ($exceptionOnOrig) {
                    if ($exceptionOnOrig->exception_type === 'cancelled') {
                        $occurrences[] = $this->formatOccurrence(
                            $sched,
                            $dateStr,
                            $isoDow,
                            $sched->start_time,
                            $sched->end_time,
                            $sched->classroom,
                            'cancelled',
                            $exceptionOnOrig->reason,
                            $plans->get($sched->id . '|' . $dateStr)
                        );
                    } elseif ($exceptionOnOrig->exception_type === 'extra') {
                        // An extra class on the regular day uses its own date and optional time.
                        $occurrences[] = $this->formatOccurrence(
                            $sched,
                            $dateStr,
                            $isoDow,
                            $exceptionOnOrig->new_start_time ?: $sched->start_time,
                            $exceptionOnOrig->new_end_time ?: $sched->end_time,
                            $exceptionOnOrig->new_classroom ?: $sched->classroom,
                            'extra',
                            $exceptionOnOrig->reason,
                            $plans->get($sched->id . '|' . $dateStr)
                        );
                    }
                    // If rescheduled away from original_date, skip original date slot
                    continue;
                }

                $plan = $plans->get($sched->id . '|' . $dateStr);
                $occurrences[] = $this->formatOccurrence(
                    $sched,
                    $dateStr,
                    $isoDow,
                    $sched->start_time,
                    $sched->end_time,
                    $sched->classroom,
                    'scheduled',
                    null,
                    $plan
                );
            }
        }

        usort($occurrences, function ($a, $b) {
            return [$a['class_date'], $a['start_time']] <=> [$b['class_date'], $b['start_time']];
        });

        return $occurrences;
    }

    private function formatOccurrence(
        ClassSchedule $sched,
        string $dateStr,
        int $dow,
        string $startTime,
        string $endTime,
        ?string $classroom,
        string $status,
        ?string $reason,
        ?WeeklyPlan $plan
    ): array {
        return [
            'class_schedule_id' => $sched->id,
            'teacher_assignment_id' => $sched->teacher_assignment_id,
            'class_date' => $dateStr,
            'day_of_week' => $dow,
            'start_time' => $startTime,
            'end_time' => $endTime,
            'classroom' => $classroom,
            'status' => $status,
            'exception_reason' => $reason,
            'subject' => $sched->assignment?->subject,
            'grade' => $sched->assignment?->grade,
            'section' => $sched->assignment?->section,
            'teacher' => $sched->assignment?->teacher,
            'weekly_plan' => $plan,
        ];
    }
}
