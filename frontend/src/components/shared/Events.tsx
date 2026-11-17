import { SimpleStorageEvent } from '@/types'
import React from 'react'

const Events = ({ events }: { events: SimpleStorageEvent[] }) => {
  return (
    <section className="mt-6">
        <h2 className="mb-2 font-semibold">Événements</h2>
        {events.length > 0 ? (
            <div className="overflow-x-auto">
                <table className="text-left">
                    <thead>
                        <tr><th className="pr-8 pb-2">Adresse</th><th className="pb-2">Nombre choisi</th></tr>
                    </thead>
                    <tbody>
                        {events.map((event, index) => (
                            <tr key={index}><td className="pr-8 py-1">{event.by}</td><td className="py-1">{event.number}</td></tr>
                        ))}
                    </tbody>
                </table>
            </div>
        ) : (
            <p>Aucun événement pour le moment.</p>
        )}
    </section>
  )
}

export default Events
