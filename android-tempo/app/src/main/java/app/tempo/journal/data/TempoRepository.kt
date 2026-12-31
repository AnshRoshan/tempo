package app.tempo.journal.data

import com.google.firebase.Firebase
import com.google.firebase.app
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.GoogleAuthProvider
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.firestoreSettings
import com.google.firebase.firestore.persistentCacheSettings
import kotlinx.coroutines.tasks.await

private const val FIRESTORE_DATABASE_ID = "ai-studio-dec4bf92-eb08-49ba-8968-b1eb5e0c5119"

class TempoRepository {
    val auth: FirebaseAuth = FirebaseAuth.getInstance()
    private val db: FirebaseFirestore = FirebaseFirestore.getInstance(
        Firebase.app,
        FIRESTORE_DATABASE_ID
    ).apply {
        firestoreSettings = firestoreSettings {
            setLocalCacheSettings(persistentCacheSettings {})
        }
    }

    fun currentUserInfo(): UserInfo? {
        val u = auth.currentUser ?: return null
        return UserInfo(
            uid = u.uid,
            displayName = u.displayName.orEmpty(),
            email = u.email.orEmpty()
        )
    }

    suspend fun signInWithGoogleIdToken(idToken: String): UserInfo {
        val cred = GoogleAuthProvider.getCredential(idToken, null)
        val result = auth.signInWithCredential(cred).await()
        val u = result.user ?: error("Sign-in succeeded without a user.")
        return UserInfo(u.uid, u.displayName.orEmpty(), u.email.orEmpty())
    }

    fun signOut() = auth.signOut()

    suspend fun upsertUserAccount(user: UserInfo, darkTheme: Boolean, activeProfileId: String) {
        val ref = db.collection("users").document(user.uid)
        val snap = ref.get().await()
        if (!snap.exists()) {
            ref.set(
                mapOf(
                    "uid" to user.uid,
                    "displayName" to user.displayName.take(80),
                    "email" to user.email.take(180),
                    "photoURL" to (auth.currentUser?.photoUrl?.toString().orEmpty().take(500)),
                    "activeProfileId" to activeProfileId,
                    "theme" to if (darkTheme) "dark" else "light",
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
        } else {
            ref.update(
                mapOf(
                    "displayName" to user.displayName.take(80),
                    "email" to user.email.take(180),
                    "photoURL" to (auth.currentUser?.photoUrl?.toString().orEmpty().take(500)),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
        }
    }

    suspend fun savePreferences(uid: String, darkTheme: Boolean? = null, activeProfileId: String? = null) {
        val data = mutableMapOf<String, Any>("updatedAt" to FieldValue.serverTimestamp())
        if (darkTheme != null) data["theme"] = if (darkTheme) "dark" else "light"
        if (activeProfileId != null) data["activeProfileId"] = activeProfileId
        db.collection("users").document(uid).update(data).await()
    }

    data class CloudWorkspace(
        val darkTheme: Boolean?,
        val activeProfileId: String?,
        val profiles: List<TrainingProfile>
    )

    suspend fun fetchWorkspace(uid: String): CloudWorkspace {
        val userDoc = db.collection("users").document(uid).get().await()
        val darkTheme = if (userDoc.exists()) userDoc.getString("theme") == "dark" else null
        val activeId = if (userDoc.exists()) userDoc.getString("activeProfileId") else null

        val profSnap = db.collection("users").document(uid)
            .collection("profiles")
            .whereEqualTo("ownerId", uid)
            .limit(25)
            .get().await()

        val profiles = profSnap.documents.map { doc ->
            val pid = doc.id
            val exSnap = db.collection("users").document(uid)
                .collection("profiles").document(pid)
                .collection("exercises")
                .whereEqualTo("ownerId", uid)
                .limit(16)
                .get().await()

            val exercises = exSnap.documents.map { e ->
                CustomExercise(
                    id = e.id,
                    name = e.getString("name").orEmpty(),
                    tip = e.getString("tip").orEmpty(),
                    sets = (e.getLong("sets") ?: 1L).toInt().coerceIn(1, 3),
                    repsRange = e.getString("repsRange") ?: "6–10",
                    perSide = e.getBoolean("perSide") == true
                )
            }

            val logSnap = db.collection("users").document(uid)
                .collection("profiles").document(pid)
                .collection("logs")
                .whereEqualTo("ownerId", uid)
                .limit(120)
                .get().await()

            val logs = logSnap.documents.associate { l ->
                val rawSets = l.get("sets") as? Map<*, *> ?: emptyMap<String, Any>()
                val parsedSets = rawSets.entries.mapNotNull { (k, v) ->
                    val key = k as? String ?: return@mapNotNull null
                    val nums = (v as? List<*>)?.mapNotNull { (it as? Number)?.toInt() } ?: emptyList()
                    if (nums.isEmpty()) null else key to nums
                }.toMap()

                val rawHabits = l.get("habits") as? Map<*, *> ?: emptyMap<String, Any>()
                val parsedHabits = rawHabits.entries.mapNotNull { (k, v) ->
                    val key = k as? String ?: return@mapNotNull null
                    key to (v == true)
                }.toMap()

                l.id to DayLog(
                    dateKey = l.id,
                    sets = parsedSets,
                    mins = l.getString("mins").orEmpty(),
                    walk = l.getString("walk").orEmpty(),
                    breaks = (l.getLong("breaks") ?: 0L).toInt().coerceIn(0, 60),
                    energy = l.getString("energy").orEmpty(),
                    status = l.getString("status").orEmpty(),
                    notes = l.getString("notes").orEmpty(),
                    weight = l.getString("weight").orEmpty(),
                    waist = l.getString("waist").orEmpty(),
                    habits = parsedHabits
                )
            }

            val habits = (doc.get("habits") as? List<*>)?.mapNotNull { it as? String }?.take(6)
                ?: listOf("Take a short walk", "Break up sitting")

            TrainingProfile(
                id = pid,
                name = doc.getString("name") ?: "My 90-day plan",
                start = doc.getString("start") ?: java.time.LocalDate.now().toString(),
                age = doc.getString("age").orEmpty(),
                weight = doc.getString("weight").orEmpty(),
                height = doc.getString("height").orEmpty(),
                goal = doc.getString("goal") ?: "consistency",
                level = doc.getString("level") ?: "returning",
                routine = doc.getString("routine") ?: "strength",
                safety = doc.getString("safety") ?: "unscreened",
                pair = doc.getString("pair") ?: "1,5",
                third = doc.getBoolean("third") == true,
                workStart = doc.getString("workStart") ?: "09:00",
                workEnd = doc.getString("workEnd") ?: "17:30",
                mob = doc.getString("mob") ?: "13:00",
                train = doc.getString("train") ?: "18:00",
                walking = (doc.getLong("walking") ?: 10L).toInt().coerceIn(5, 30),
                study = doc.getBoolean("study") == true,
                gate = doc.getBoolean("gate") == true,
                habits = habits,
                customExercises = exercises,
                logs = logs
            )
        }

        return CloudWorkspace(darkTheme, activeId, profiles)
    }

    suspend fun saveProfile(uid: String, profile: TrainingProfile, isCreate: Boolean) {
        val data = mutableMapOf<String, Any>(
            "ownerId" to uid,
            "name" to profile.name.trim().take(42).ifEmpty { "My 90-day plan" },
            "start" to profile.start,
            "age" to profile.age.take(10),
            "weight" to profile.weight.take(10),
            "height" to profile.height.take(10),
            "goal" to profile.goal,
            "level" to profile.level,
            "routine" to profile.routine,
            "safety" to profile.safety,
            "pair" to profile.pair,
            "third" to profile.third,
            "workStart" to profile.workStart,
            "workEnd" to profile.workEnd,
            "mob" to profile.mob,
            "train" to profile.train,
            "walking" to profile.walking.coerceIn(5, 30),
            "study" to profile.study,
            "gate" to profile.gate,
            "habits" to profile.habits.take(6).map { it.trim().take(36) }.filter { it.isNotEmpty() },
            "updatedAt" to FieldValue.serverTimestamp()
        )
        val ref = db.collection("users").document(uid).collection("profiles").document(profile.id)
        if (isCreate) {
            data["createdAt"] = FieldValue.serverTimestamp()
            ref.set(data).await()
        } else {
            data.remove("ownerId")
            ref.update(data).await()
        }
    }

    suspend fun saveExercise(uid: String, profileId: String, ex: CustomExercise, isCreate: Boolean) {
        val data = mutableMapOf<String, Any>(
            "ownerId" to uid,
            "name" to ex.name.trim().take(48),
            "tip" to ex.tip.trim().take(240),
            "sets" to ex.sets.coerceIn(1, 3),
            "repsRange" to ex.repsRange.trim().take(20).ifEmpty { "6–10" },
            "perSide" to ex.perSide,
            "updatedAt" to FieldValue.serverTimestamp()
        )
        val ref = db.collection("users").document(uid)
            .collection("profiles").document(profileId)
            .collection("exercises").document(ex.id)
        if (isCreate) {
            data["createdAt"] = FieldValue.serverTimestamp()
            ref.set(data).await()
        } else {
            data.remove("ownerId")
            ref.update(data).await()
        }
    }

    suspend fun deleteExercise(uid: String, profileId: String, exerciseId: String) {
        db.collection("users").document(uid)
            .collection("profiles").document(profileId)
            .collection("exercises").document(exerciseId)
            .delete().await()
    }

    suspend fun saveDayLog(uid: String, profileId: String, log: DayLog) {
        val data = mapOf(
            "ownerId" to uid,
            "dateKey" to log.dateKey,
            "sets" to log.sets,
            "mins" to log.mins.take(10),
            "walk" to log.walk.take(10),
            "breaks" to log.breaks.coerceIn(0, 60),
            "energy" to log.energy,
            "status" to log.status,
            "notes" to log.notes.take(1200),
            "weight" to log.weight.take(10),
            "waist" to log.waist.take(10),
            "habits" to log.habits,
            "updatedAt" to FieldValue.serverTimestamp()
        )
        db.collection("users").document(uid)
            .collection("profiles").document(profileId)
            .collection("logs").document(log.dateKey)
            .set(data).await()
    }
}
