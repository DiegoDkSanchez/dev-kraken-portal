// The caller owns the transaction so deletion and its audit record commit together.
export async function deleteEstimate(db, estimateId, user, audit) {
  const { rows } = await db.query(
    "DELETE FROM estimates WHERE id=$1 RETURNING project_id,number",
    [estimateId],
  );
  if (!rows[0]) {
    throw Object.assign(new Error("Estimate not found"), { status: 404 });
  }
  await audit(db, {
    projectId: rows[0].project_id,
    user,
    action: `Deleted EST-${rows[0].number}`,
  });
}
