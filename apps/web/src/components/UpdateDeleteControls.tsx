'use client';

import Link from 'next/link';
import React from 'react';
import {EditIcon, TrashIcon} from "@/components/ui/icons";

type Props = {
    type: string;
    id: number;
    buttonClassName?: string;
    className?: string;
    linkClassName?: string;
    onDelete?: () => void;
    redirectTo?: string;
};

const UpdateDeleteControls: React.FC<Props> = ({
    type,
    id,
    buttonClassName = "inline-flex cursor-pointer items-center justify-center border border-red-200 bg-transparent px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50",
    className = "flex gap-2",
    linkClassName = "inline-flex items-center justify-center border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50",
    onDelete,
    redirectTo,
}) => {

    const handleDelete = async () => {
        if (!confirm('Підтвердити видалення?')) return;

        try {
            const res = await fetch(`/api/${type}/${id}`, { method: 'DELETE' });
            if (!res.ok) {
                const data = await res.json();
                alert(data.error || 'Помилка під час видалення');
                return;
            }
            alert('Успішно видалено');
            if (redirectTo) {
                window.location.href = redirectTo;
                return;
            }
            onDelete?.();
        } catch (e) {
            alert('Не вдалося зʼєднатися із сервером');
            console.error(e);
        }
    };

    return (
        <div className={className}>
            <Link href={`/${type}/update/${id}`} className={linkClassName}>
                <EditIcon className="shrink-0" size={15} />
                <span className="ml-1.5">Редагувати</span>
            </Link>
            <button
                onClick={handleDelete}
                className={buttonClassName}
                type="button"
            >
                <TrashIcon className="shrink-0" size={15} />
                <span className="ml-1.5">Видалити</span>
            </button>
        </div>
    );
};

export default UpdateDeleteControls;
