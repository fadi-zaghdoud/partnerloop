import React from "react";
import { Line } from "react-chartjs-2";
import 'chart.js/auto';

const LineChart = ({ data, height = 300, options = {} }) => {
    const defaultOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                display: true,
                position: 'top',
            },
            tooltip: {
                enabled: true,
            },
        },
        scales: {
            x: {
                grid: {
                    display: false,
                },
                ticks: {
                    color: '#666',
                },
            },
            y: {
                beginAtZero: true,
                grid: {
                    color: '#e0e0e0',
                },
                ticks: {
                    color: '#666',
                },
            },
        },
        elements: {
            point: {
                radius: 4,
                hoverRadius: 6,
            },
            line: {
                tension: 0.4,
            },
        },
        ...options,
    };

    return (
        <div style={{ height: `${height}px` }}>
            <Line data={data} options={defaultOptions} />
        </div>
    );
};

export default LineChart;
