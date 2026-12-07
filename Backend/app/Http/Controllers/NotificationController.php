<?php

namespace App\Http\Controllers;

use App\Models\Notification;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    /** As notificações do próprio agente, mais recentes primeiro. */
    public function index(Request $request)
    {
        $officer = $request->user();

        return response()->json([
            'items' => Notification::where('officer_id', $officer->id)
                ->latest('id')
                ->limit(100)
                ->get(),
            'unread' => Notification::where('officer_id', $officer->id)->unread()->count(),
        ]);
    }

    /** Marca uma como lida. */
    public function read(Request $request, Notification $notification)
    {
        $this->mine($request, $notification);
        $notification->forceFill(['read_at' => now()])->save();

        return $notification;
    }

    /** Marca todas as do agente como lidas. */
    public function readAll(Request $request)
    {
        $n = Notification::where('officer_id', $request->user()->id)
            ->unread()
            ->update(['read_at' => now()]);

        return response()->json(['ok' => true, 'marcadas' => $n]);
    }

    /** Remove uma notificação. */
    public function destroy(Request $request, Notification $notification)
    {
        $this->mine($request, $notification);
        $notification->delete();

        return response()->noContent();
    }

    /** Limpa a caixa do agente. */
    public function clear(Request $request)
    {
        $n = Notification::where('officer_id', $request->user()->id)->delete();

        return response()->json(['ok' => true, 'removidas' => $n]);
    }

    /** As notificações são pessoais: ninguém mexe nas dos outros. */
    private function mine(Request $request, Notification $notification): void
    {
        if ($notification->officer_id !== $request->user()->id) {
            abort(403, 'Esta notificação não é tua.');
        }
    }
}
