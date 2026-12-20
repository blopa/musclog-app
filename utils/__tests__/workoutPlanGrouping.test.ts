import {
  filterWorkoutPlans,
  groupTemplatesByPlan,
  type PlanMembershipSummary,
  type WorkoutPlanSummary,
  type WorkoutTemplateSummary,
} from '@/utils/workoutPlanGrouping';

const plans: WorkoutPlanSummary[] = [
  { id: 'weekly', name: 'Push Pull Legs', cycleType: 'weekly' },
  { id: 'rotating', name: 'Rotation', cycleType: 'rotating' },
];
const templates: WorkoutTemplateSummary[] = [
  { id: 'push', name: 'Push', exerciseCount: 4 },
  { id: 'pull', name: 'Pull', exerciseCount: 5 },
  { id: 'legs', name: 'Legs', exerciseCount: 6 },
  { id: 'cardio', name: 'Cardio', description: 'Easy run', exerciseCount: 1 },
];

describe('groupTemplatesByPlan', () => {
  it('places many-to-many templates in every matching section and leaves zero-membership templates unplanned', () => {
    const memberships: PlanMembershipSummary[] = [
      { planId: 'weekly', templateId: 'push', weekDays: [0], position: 0 },
      { planId: 'rotating', templateId: 'push', position: 1 },
      { planId: 'rotating', templateId: 'pull', position: 0 },
    ];

    const result = groupTemplatesByPlan(plans, memberships, templates);

    expect(result.sections[0].workouts.map(({ template }) => template.id)).toEqual(['push']);
    expect(result.sections[1].workouts.map(({ template }) => template.id)).toEqual([
      'pull',
      'push',
    ]);
    expect(result.unplanned.map((template) => template.id)).toEqual(['legs', 'cardio']);
  });

  it('returns the whole filtered library as unplanned when given no plans', () => {
    const memberships: PlanMembershipSummary[] = [
      { planId: 'weekly', templateId: 'push', weekDays: [0], position: 0 },
    ];

    const result = groupTemplatesByPlan([], memberships, templates);

    expect(result.sections).toEqual([]);
    expect(result.unplanned).toEqual(templates);
  });

  it('applies the search query to the flat, plan-less list too', () => {
    const result = groupTemplatesByPlan([], [], templates, 'easy run');

    expect(result.sections).toEqual([]);
    expect(result.unplanned.map((template) => template.id)).toEqual(['cardio']);
  });

  it('sorts weekly days first and unscheduled members last', () => {
    const memberships: PlanMembershipSummary[] = [
      { planId: 'weekly', templateId: 'push', weekDays: [4], position: 0 },
      { planId: 'weekly', templateId: 'pull', position: 1 },
      { planId: 'weekly', templateId: 'legs', weekDays: [1], position: 2 },
    ];

    const result = groupTemplatesByPlan(plans, memberships, templates);

    expect(result.sections[0].workouts.map(({ template }) => template.id)).toEqual([
      'legs',
      'push',
      'pull',
    ]);
  });

  it('drops dangling memberships and empty plan sections', () => {
    const result = groupTemplatesByPlan(
      plans,
      [{ planId: 'weekly', templateId: 'deleted', position: 0 }],
      templates
    );

    expect(result.sections).toEqual([]);
    expect(result.unplanned).toEqual(templates);
  });

  it('treats a template with only an orphaned plan membership as unplanned', () => {
    const result = groupTemplatesByPlan(
      plans,
      [{ planId: 'deleted-plan', templateId: 'push', position: 0 }],
      templates
    );

    expect(result.unplanned).toContainEqual(templates[0]);
  });

  it('matches a plan name by returning all of that plan workouts', () => {
    const memberships: PlanMembershipSummary[] = [
      { planId: 'weekly', templateId: 'push', weekDays: [0], position: 0 },
      { planId: 'weekly', templateId: 'legs', weekDays: [2], position: 1 },
    ];

    const result = groupTemplatesByPlan(plans, memberships, templates, 'ppl');
    expect(result.sections).toEqual([]);

    const namedResult = groupTemplatesByPlan(
      [{ ...plans[0], name: 'PPL' }],
      memberships,
      templates,
      'ppl'
    );
    expect(namedResult.sections[0].workouts).toHaveLength(2);
  });

  it('matches workout names/descriptions and searches unplanned workouts', () => {
    const result = groupTemplatesByPlan(plans, [], templates, 'easy');
    expect(result.sections).toEqual([]);
    expect(result.unplanned.map((template) => template.id)).toEqual(['cardio']);
  });
});

describe('workout plan archive views', () => {
  const archived = { ...plans[0], isArchived: true };
  const membership = { planId: archived.id, templateId: 'push', weekDays: [0], position: 0 };

  it('only shows archived plans in the Archived tab and searches their names and descriptions', () => {
    const all = [{ ...archived, description: 'Home gym' }, plans[1]];

    expect(filterWorkoutPlans(all, 'archived', ' home ').map((plan) => plan.id)).toEqual([
      archived.id,
    ]);
    expect(filterWorkoutPlans(all, 'archived', 'rotation')).toEqual([]);
    expect(filterWorkoutPlans(all, 'active')).toEqual([plans[1]]);
  });

  it('keeps an archived plan’s workout available and groups it again when the plan is restored', () => {
    const activeWhileArchived = filterWorkoutPlans([archived], 'active');
    expect(groupTemplatesByPlan(activeWhileArchived, [membership], templates).unplanned).toEqual(
      templates
    );

    const activeAfterRestore = filterWorkoutPlans([plans[0]], 'active');
    const restored = groupTemplatesByPlan(activeAfterRestore, [membership], templates);
    expect(restored.sections[0].workouts[0].membership).toEqual(membership);
    expect(restored.unplanned.map((template) => template.id)).not.toContain('push');
  });
});
