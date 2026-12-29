import { Activity, Team, User, Workout } from '../models/index.js';
import mongoose from 'mongoose';

function clientError(message: string, status = 400) {
  return Object.assign(new Error(message), { status });
}

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(input: unknown) {
  if (!input || typeof input !== 'object') {
    throw clientError('Activity input is required');
  }

  const body = input as Record<string, unknown>;
  const { userId, teamId, type, minutes } = body;

  if (
    typeof userId !== 'string'
    || typeof teamId !== 'string'
    || typeof type !== 'string'
    || type.trim().length === 0
    || typeof minutes !== 'number'
    || !Number.isFinite(minutes)
    || minutes <= 0
  ) {
    throw clientError('A valid userId, teamId, type, and positive minutes are required');
  }

  if (
    !mongoose.isValidObjectId(userId)
    || !mongoose.isValidObjectId(teamId)
  ) {
    throw clientError('userId and teamId must be valid ObjectIds');
  }

  const [user, team] = await Promise.all([
    User.findById(userId).select('_id').lean(),
    Team.findById(teamId).select('_id').lean(),
  ]);

  if (!user) throw clientError('User not found', 404);
  if (!team) throw clientError('Team not found', 404);

  return Activity.create({
    user: user._id,
    team: team._id,
    type: type.trim(),
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(input: unknown) {
  if (!input || typeof input !== 'object') {
    throw clientError('Team input is required');
  }

  const body = input as Record<string, unknown>;
  const { name, mascot, members } = body;

  if (typeof name !== 'string' || name.trim().length === 0) {
    throw clientError('Team name is required');
  }
  if (typeof mascot !== 'string' || mascot.trim().length === 0) {
    throw clientError('Team mascot is required');
  }

  const memberIds = members === undefined ? [] : members;
  if (!Array.isArray(memberIds) || memberIds.some((id) => typeof id !== 'string' || !mongoose.isValidObjectId(id))) {
    throw clientError('Team members must be valid ObjectId strings');
  }

  if (memberIds.length > 0) {
    const existingMembers = await User.find({
      _id: { $in: memberIds },
    }).select('_id').lean();
    if (existingMembers.length !== memberIds.length) {
      throw clientError('One or more team members were not found', 404);
    }
  }

  return Team.create({
    name: name.trim(),
    mascot: mascot.trim(),
    members: memberIds,
  });
}

export async function getLeaderboard() {
  const totals = await Activity.aggregate<{ _id: mongoose.Types.ObjectId; totalPoints: number }>([
    { $group: { _id: '$team', totalPoints: { $sum: '$points' } } },
  ]);

  if (totals.length === 0) return [];

  const teamIds = totals.map((entry) => entry._id);
  const teams = await Team.find({ _id: { $in: teamIds } }).lean();
  const teamsById = new Map(
    teams.map((team) => [team._id.toString(), team]),
  );

  return totals
    .map((entry) => {
      const team = teamsById.get(entry._id.toString());
      return team
        ? { teamName: team.name, totalPoints: entry.totalPoints }
        : null;
    })
    .filter((entry): entry is { teamName: string; totalPoints: number } => entry !== null)
    .sort((a, b) =>
      b.totalPoints - a.totalPoints
      || a.teamName.localeCompare(b.teamName),
    )
    .map((entry, index) => ({ ...entry, rank: index + 1 }));
}

export async function suggestWorkouts(userEmail: string) {
  if (typeof userEmail !== 'string' || userEmail.trim().length === 0) {
    throw clientError('User email is required');
  }

  const normalizedEmail = decodeURIComponent(userEmail).trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).lean();
  if (!user) {
    throw clientError('User not found', 404);
  }

  const recentActivity = await Activity.findOne({ user: user._id })
    .sort({ occurredAt: -1 })
    .lean();

  const activityFocus = recentActivity?.type === 'run'
    ? 'endurance'
    : recentActivity?.type === 'strength'
      ? 'strength'
      : undefined;
  const focus = activityFocus ?? user.fitnessGoal;

  const workouts = await Workout.find({
    focus: { $regex: `^${focus}$`, $options: 'i' },
  }).lean();

  if (workouts.length === 0) {
    return [];
  }

  const reason = recentActivity
    ? `Matches recent ${recentActivity.type} activity and ${focus} goal`
    : `Matches ${focus} fitness goal`;

  return workouts.map((workout) => ({ ...workout, reason }));
}

export { User };
