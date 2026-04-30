import * as StoreReview from 'expo-store-review';
import { getDatabase } from '../db/database';

const MIN_SEARCHES = 5;
const MIN_DAYS_INSTALLED = 5;

export async function checkAndPromptReview(
  searchCount: number
): Promise<void> {
  try {
    const isAvailable = await StoreReview.isAvailableAsync();
    if (!isAvailable) return;

    const db = getDatabase();

    const alreadyAsked = db.executeSync(
      "SELECT value FROM app_state WHERE key = 'review_prompted'"
    );
    if (alreadyAsked.rows?.[0]?.value) return;

    const installDateResult = db.executeSync(
      "SELECT value FROM app_state WHERE key = 'install_date'"
    );

    const installDate = installDateResult.rows?.[0]?.value as string | null;

    if (!installDate) {
      db.executeSync(
        "INSERT OR REPLACE INTO app_state (key, value) VALUES ('install_date', ?)",
        [String(Date.now())]
      );
      return;
    }

    const daysSinceInstall =
      (Date.now() - Number(installDate)) / (1000 * 60 * 60 * 24);

    if (
      searchCount >= MIN_SEARCHES &&
      daysSinceInstall >= MIN_DAYS_INSTALLED
    ) {
      await StoreReview.requestReview();
      db.executeSync(
        "INSERT OR REPLACE INTO app_state (key, value) VALUES ('review_prompted', '1')"
      );
    }
  } catch (e) {
    // Silently fail — never interrupt the user experience
  }
}