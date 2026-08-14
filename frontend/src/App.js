import React, { useEffect, useState } from 'react';

export default function App() {
        const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:3001/api';
        const [message, setMessage] = useState('');
        const [data, setData] = useState([]);

        useEffect(() => {
                fetch(`${apiUrl}/message`)
                        .then((r) => r.json())
                        .then((d) => setMessage(d && d.text ? d.text : ''))
                        .catch((e) => console.error('message fetch error', e));

                fetch(`${apiUrl}/data`)
                        .then((r) => r.json())
                        .then((d) => {
                                if (Array.isArray(d)) {
                                        setData(d);
                                } else {
                                        console.error('unexpected /data response', d);
                                        setData([]);
                                }
                        })
                        .catch((e) => {
                                console.error('data fetch error', e);
                                setData([]);
                        });
        }, [apiUrl]);

        return (
                <div style={{ fontFamily: 'Arial', padding: 20 }}>
                        <h1>Cloud Infrastructure Project</h1>
                        <p>Message from backend: {message}</p>
                        <h2>Data from Database:</h2>
                        <ul>
                                {data.map((item) => (
                                        <li key={item.id}>{item.content}</li>
                                ))}
                        </ul>
                </div>
        );
}
