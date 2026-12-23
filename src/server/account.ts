// Deleting a customer account from the app (Apple and Google both require this).
import { setBlocked } from "./blocked";
import { ApiError } from "./http";
import { removeCustomerNotes } from "./customer-notes";
import { getStore, type UserRecord } from "./db";
import { leaveGym } from "./gyms";
import { summaryOf } from "./khata";
import { isOpen, statusOf } from "./store/types";

export async function deleteAccount(user: UserRecord, q: { confirm: boolean; forfeitWallet: boolean }) {
  if (!q.confirm) throw new ApiError(400, "confirm_needed", "Send confirm=true to delete the account. This can't be undone.");
  await getStore().deleteUser(user.id, (u, orders, khata) => {
    const open = orders.filter((o) => isOpen(statusOf(o)));
    if (open.length) {
      throw new ApiError(409, "open_orders", "You have an order on the way. Delete your account after it is delivered or cancelled.", {
        orderIds: open.map((o) => o.id),
      });
    }
    const { due } = summaryOf(khata);
    if (due > 0) throw new ApiError(409, "khata_due", `You still owe ₹${due} on your khata. Pay it before you delete your account.`, { due });
    if (u.wallet > 0 && !q.forfeitWallet) {
      throw new ApiError(409, "wallet_balance", `You still have ₹${u.wallet} in your Pakkinti wallet. It will be lost if you delete the account.`, { balance: u.wallet });
    }
  });
  await removeCustomerNotes(user.id);
  await leaveGym(user.id);
  await setBlocked(user.id, null);
}
