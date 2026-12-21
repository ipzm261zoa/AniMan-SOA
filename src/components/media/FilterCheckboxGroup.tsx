import type {CatalogRangeOption} from "@/lib/helpers/catalog";
import {CaretDownIcon} from "@/components/ui/icons";

type Props = {
    label: string;
    name: string;
    options: CatalogRangeOption[];
    selected: string[];
};

export default function FilterCheckboxGroup({label, name, options, selected}: Props) {
    return (
        <details className="group border-t border-am-border px-4 first:border-t-0">
            <summary className="flex cursor-pointer list-none items-center justify-between py-3 text-[11px] font-bold uppercase tracking-wide text-am-ink">
                {label}
                <span className="text-am-ink-3 transition group-open:rotate-180">
                    <CaretDownIcon size={12} />
                </span>
            </summary>
            <div className="grid max-h-52 gap-0.5 overflow-y-auto pb-3">
                {options.length > 0 ? (
                    options.map((option) => (
                        <label className="flex min-h-8 items-center gap-2 text-sm text-am-ink-2" key={option.value}>
                            <input
                                className="h-4 w-4 accent-am-primary"
                                defaultChecked={selected.includes(option.value)}
                                name={name}
                                type="checkbox"
                                value={option.value}
                            />
                            <span>{option.label}</span>
                        </label>
                    ))
                ) : (
                    <span className="py-1 text-sm text-am-ink-3">Немає варіантів</span>
                )}
            </div>
        </details>
    );
}
