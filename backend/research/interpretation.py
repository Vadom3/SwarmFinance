"""Calculate price-path evidence independently of model output."""
from statistics import median


def movement_facts(data, peers):
    move = data.get("move") or {}
    change = move.get("change_pct", data["change_pct"])
    facts = {"period_pct": data["change_pct"], "move_pct": change}
    if "aligned_steps" in data:
        facts.update(aligned_steps=data["aligned_steps"], total_steps=data["samples"] - 1)
        if "flat_steps" in data:
            facts["flat_steps"] = data["flat_steps"]
            facts["opposing_steps"] = facts["total_steps"] - data["flat_steps"] - data["aligned_steps"]
    after = move.get("after_change_pct")
    if move.get("from_ms") is not None and after is not None and change > -100 and after > -100:
        # Chain returns multiplicatively. A rebound of the same magnitude need not erase a fall.
        factor = (1 + change / 100) * (1 + after / 100)
        facts.update(
            before_pct=((1 + data["change_pct"] / 100) / factor - 1) * 100,
            net_since_start_pct=(factor - 1) * 100,
            after_pct=after,
            outcome=move.get("outcome"),
            follow_minutes=round((data["end_ms"] - move["to_ms"]) / 60000, 1),
        )
        if move.get("first_retracement_ms"):
            facts["recovery_minutes"] = round((move["first_retracement_ms"] - move["to_ms"]) / 60000, 1)
    if peers:
        benchmark = median(p["change_pct"] for p in peers)
        facts.update(peer_count=len(peers), peer_median_pct=benchmark,
                     same_direction=sum(change * p["change_pct"] > 0 for p in peers),
                     difference_pp=change - benchmark)
    pool = data.get("pool") or {}
    buys, sells = pool.get("buys"), pool.get("sells")
    if buys is not None and sells is not None and buys + sells:
        facts.update(sell_share_pct=sells * 100 / (buys + sells), swaps=buys + sells,
                     dex=pool["dex"], pool_minutes=pool["minutes"])
    return facts


def interpret(data, peers, language):
    facts = movement_facts(data, peers)
    def local(en, uk, pl):
        return {"uk": uk, "pl": pl}.get(language, en)

    def number(value):
        return f"{value:+.3f}" if abs(value) >= .0005 else "0.000"

    symbol = data.get("symbol", "")
    lines = []
    outcome = facts.get("outcome")
    if "aligned_steps" in facts:
        count, total = facts["aligned_steps"], facts["total_steps"]
        lines.append(local(
            f"{count} of {total} intervals followed the overall direction of the move.",
            f"У {count} із {total} проміжків ціна рухалася в напрямку загальної зміни.",
            f"W {count} z {total} przedziałów cena zmieniała się zgodnie z kierunkiem całego ruchu."))
        if "flat_steps" in facts:
            flat, opposite = facts["flat_steps"], facts["opposing_steps"]
            lines.append(local(
                f"Intervals in the opposite direction: {opposite}. Unchanged quotes: {flat}.",
                f"Проміжків із протилежним рухом — {opposite}, без зміни ціни — {flat}.",
                f"Przedziały z ruchem przeciwnym: {opposite}. Bez zmiany ceny: {flat}."))
            if opposite:
                lines.append(local(
                    "The price moved both ways. The net change alone can overstate how consistent the trend was.",
                    "Ціна рухалася в обох напрямках. За підсумковою зміною можна переоцінити стійкість тренду.",
                    "Cena zmieniała się w obu kierunkach. Sama zmiana netto może zawyżać ocenę trwałości trendu."))
    if outcome and outcome != "pending":
        before = number(facts["before_pct"])
        net = number(facts["net_since_start_pct"])
        period = number(facts["period_pct"])
        if outcome == "reversed":
            move = number(facts["move_pct"])
            lines.append(local(
                f"The {move}% move in {symbol} was fully reversed. By the end of the period {symbol} was {net}% from its pre-move level.",
                f"{symbol} повністю відіграв зміну на {move}%. На кінець періоду зміна відносно ціни перед рухом становила {net}%.",
                f"Zmiana ceny {symbol} o {move}% została całkowicie odwrócona. Na koniec okresu zmiana względem ceny sprzed ruchu wyniosła {net}%."))
        elif outcome == "partial":
            lines.append(local(
                f"The reversal was incomplete. {symbol} ended {net}% from its pre-move level.",
                f"Рух відіграно лише частково. Наприкінці періоду ціна {symbol} відрізнялася від рівня перед рухом на {net}%.",
                f"Ruch został odrobiony tylko częściowo. Cena {symbol} zakończyła okres {net}% względem poziomu sprzed ruchu."))
        else:
            lines.append(local(
                f"The move held through the last observation. The net change since it began was {net}%.",
                f"До останнього спостереження рух зберігся. Від його початку ціна змінилася на {net}%.",
                f"Ruch utrzymał się do ostatniego odczytu. Od jego początku cena zmieniła się o {net}%."))
        if facts["before_pct"] * facts["net_since_start_pct"] < 0 and facts["period_pct"] * facts["before_pct"] > 0:
            lines.append(local(
                f"The period return of {period}% reflects earlier trading. The price was already {before}% from the opening price before the largest step.",
                f"Підсумок періоду ({period}%) пояснюється попередньою динамікою. До найбільшого руху ціна вже змінилася на {before}%.",
                f"O wyniku okresu ({period}%) zdecydował wcześniejszy ruch. Przed największą zmianą cena przesunęła się już o {before}%."))
        if "recovery_minutes" in facts:
            mins = facts["recovery_minutes"]
            lines.append(local(f"The first observed retracement to the starting level took {mins:g} min.",
                               f"Першу ціну на початковому рівні або за ним зафіксовано через {mins:g} хв.",
                               f"Pierwszy powrót do poziomu początkowego odnotowano po {mins:g} min."))
    elif outcome == "pending":
        lines.append(local("The move ends at the last sample. Its persistence is still unknown.",
                           "Рух закінчується на останньому спостереженні. Ще невідомо, чи ціна втримається.",
                           "Ruch kończy się na ostatnim odczycie. Nie wiadomo jeszcze, czy się utrzyma."))
    if peers:
        ref = peers[0]["symbol"] if len(peers) == 1 else local("the peer median", "медіаною інших токенів", "medianą grupy")
        gap = number(facts["difference_pp"])
        if facts["same_direction"] == len(peers):
            lines.append(local(
                f"{symbol} moved with {ref} (difference {gap} pp). A shared shock is plausible. This weakens a purely token-specific explanation.",
                f"{symbol} рухався в одному напрямку з {ref} (різниця {gap} в. п.). Можливий спільний чинник. Версія про подію лише для {symbol} має менше підтримки.",
                f"{symbol} poruszał się zgodnie z {ref} (różnica {gap} p.p.). Możliwy jest wspólny impuls. Słabiej wspiera to hipotezę zdarzenia dotyczącego tylko {symbol}."))
        elif facts["move_pct"]:
            lines.append(local(
                f"The return gap versus {ref} was {gap} pp. The divergence weakens the case for a uniform market move.",
                f"Різниця порівняно з {ref} становила {gap} в. п. Розбіжність послаблює версію про односпрямований рух ринку.",
                f"Różnica względem {ref} wyniosła {gap} p.p. Rozbieżność osłabia hipotezę jednolitego ruchu rynku."))
    if "sell_share_pct" in facts:
        share, dex, minutes = facts["sell_share_pct"], facts["dex"], facts["pool_minutes"]
        lines.append(local(
            f"Sells made up {share:.1f}% of swaps in the {dex} pool over {minutes} min. Counts alone cannot identify net flows or the trigger.",
            f"У пулі {dex} за {minutes} хв на продажі припало {share:.1f}% обмінів. За кількістю угод неможливо встановити чистий потік коштів чи причину руху.",
            f"Sprzedaż stanowiła {share:.1f}% transakcji w puli {dex} w ciągu {minutes} min. Liczba transakcji nie określa przepływu netto ani przyczyny ruchu."))
    return lines
