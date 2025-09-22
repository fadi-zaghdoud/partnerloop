import React from "react";
import { Bar } from "react-chartjs-2";
import 'chart.js/auto';

const BarChart = ({ data, height = 300, options = {} }) => {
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
                    callback: function(value) {
                        return '$' + value.toLocaleString();
                    },
                },
            },
        },
        ...options,
    };

    return (
        <div style={{ height: `${height}px` }}>
            <Bar data={data} options={defaultOptions} />
        </div>
    );
};

export default BarChart;
